import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, createTraceId, getClientKey } from "@/lib/security/api-guard";
import { getSargaGroupedSplit } from "@/lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import type { UnifiedSanskritShlokaUnderstanding } from "@/lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { loadStage8Model } from "@/lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { buildStage9SemanticRepresentation } from "@/lib/offline-telugu-semantic-engine/stage9-sentence-understanding";
import { reconstructStage10SemanticMeaning } from "@/lib/offline-telugu-semantic-engine/stage10-semantic-meaning";
import {
  consumeSessionRequestId,
  emptyFieldAnnotations,
  emptyJudgments,
  loadStage7Reviews,
  rollbackStage7Review,
  selectFirst10BatchCoordinates,
  submitStage7Review,
  verifyLocalReviewerSession,
  type Stage7FieldAnnotations,
  type Stage7FieldConfidence,
  type Stage7FieldVerdict,
  type Stage7JudgmentFields,
  type Stage7ReviewRecord,
  type Stage7ReviewStatus,
} from "@/lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const VALID_STATUSES = new Set<Stage7ReviewStatus>([
  "PENDING",
  "IN_REVIEW",
  "HUMAN_CORRECTED",
  "INDEPENDENTLY_VERIFIED",
  "DISPUTED",
  "INSUFFICIENT_EVIDENCE",
]);

const VALID_CONFIDENCES = new Set<Stage7FieldConfidence>(["", "high", "medium", "low", "uncertain"]);
const VALID_VERDICTS = new Set<Stage7FieldVerdict>([
  "",
  "CORRECT",
  "INCORRECT",
  "PARTIALLY_CORRECT",
  "UNCERTAIN",
  "INSUFFICIENT_EVIDENCE",
]);

function extractSessionToken(req: NextRequest): string | null {
  const cookieToken = req.cookies.get("stage7_session")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function enrichRecordHypotheses(rec: Stage7ReviewRecord) {
  try {
    const pred = rec.originalModelPrediction as unknown as UnifiedSanskritShlokaUnderstanding;
    if (!pred || !Array.isArray(pred.tokens)) return rec;
    const model = loadStage8Model();
    const split = getSargaGroupedSplit(pred.kaanda || 1, pred.sarga || 1);
    const { stage8, semantic } = buildStage9SemanticRepresentation({
      understanding: pred,
      split,
      model,
      goldRecords: {},
    });
    const stage10 = reconstructStage10SemanticMeaning({
      understanding: pred,
      split,
      model,
      goldRecords: {},
    });
    return {
      ...rec,
      unverifiedStage8to10: {
        stage8PredicateType: stage8.predicateType,
        stage8PredicateToken: stage8.predicateToken,
        stage8SubjectToken: stage8.subjectToken,
        stage8TokenSummary: stage8.tokens.map((t) => `${t.normalized}[${t.pos}:${t.evidenceCategory}]`),
        stage9Clauses: semantic.clauses.map((c) => `${c.clauseType}:${c.predicateToken || "—"}`),
        stage9Negated: semantic.negationAndConditions.negated,
        stage9Conditional: semantic.negationAndConditions.hasCondition,
        stage9RelCorrel: semantic.negationAndConditions.hasRelativeCorrelative,
        stage10Completeness: stage10.completenessStatus,
        stage10Speaker: stage10.speaker.name,
        stage10Addressee: stage10.addressee.name,
        stage10MainProposition: stage10.mainProposition,
        stage10SecondaryCount: stage10.secondaryPropositions.length,
        stage10Ambiguities: stage10.ambiguities,
      },
    };
  } catch {
    return rec;
  }
}

export async function GET(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`stage7-review-get:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }

  const records = loadStage7Reviews();
  const coordinate = req.nextUrl.searchParams.get("coordinate");
  if (coordinate) {
    const rec = records[coordinate] ? enrichRecordHypotheses(records[coordinate]) : null;
    return NextResponse.json({ success: true, record: rec, traceId });
  }

  const statusFilter = req.nextUrl.searchParams.get("status");
  const batchFilter = req.nextUrl.searchParams.get("batch");
  const firstBatchCoords = selectFirst10BatchCoordinates(records);
  const firstBatchSet = new Set(firstBatchCoords);

  const list = Object.values(records)
    .filter((r) => {
      if (batchFilter === "first10" && !firstBatchSet.has(r.coordinate)) return false;
      if (statusFilter && statusFilter !== "ALL" && statusFilter !== "FIRST_10" && r.status !== statusFilter) return false;
      if (statusFilter === "FIRST_10" && !firstBatchSet.has(r.coordinate)) return false;
      return true;
    })
    .map((r) => (firstBatchSet.has(r.coordinate) ? enrichRecordHypotheses(r) : r));
  const counts: Record<string, number> = {};
  for (const r of Object.values(records)) {
    counts[r.status] = (counts[r.status] || 0) + 1;
  }

  return NextResponse.json({
    success: true,
    total: Object.keys(records).length,
    counts,
    firstBatchCoordinates: firstBatchCoords,
    items: list,
    traceId,
  });
}

export async function POST(req: NextRequest) {
  const traceId = createTraceId();
  const rl = checkRateLimit(`stage7-review-post:${getClientKey(req.headers)}`);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: "Rate limit exceeded.", traceId }, { status: 429 });
  }

  // 1. Strict session authentication required for ALL write operations (no api_declared bypass)
  const session = verifyLocalReviewerSession(extractSessionToken(req));
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Authentication required. Valid local reviewer session missing or expired.", traceId },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const coordinate = String(body?.coordinate || "").trim();
    if (!/^\d+\.\d+\.\d+$/.test(coordinate)) {
      return NextResponse.json({ success: false, error: "Invalid coordinate.", traceId }, { status: 400 });
    }

    // 2. Reject forged reviewerId / actor / session role in request payload
    if (body?.reviewerId !== undefined && String(body.reviewerId).trim().toLowerCase() !== session.reviewerId.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: "Forbidden: reviewerId does not match authenticated session.", traceId },
        { status: 403 }
      );
    }
    if (body?.actor !== undefined && String(body.actor).trim().toLowerCase() !== session.reviewerId.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: "Forbidden: actor does not match authenticated session.", traceId },
        { status: 403 }
      );
    }
    if (
      (body?.role !== undefined && String(body.role).trim() !== session.role) ||
      (body?.sessionRole !== undefined && String(body.sessionRole).trim() !== session.role)
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden: forged reviewer role rejected.", traceId },
        { status: 403 }
      );
    }

    // 3. Replay protection via requestId
    if (body?.requestId !== undefined) {
      const requestId = String(body.requestId).trim();
      if (!requestId || !consumeSessionRequestId(session.sessionId, requestId)) {
        return NextResponse.json(
          { success: false, error: "Replayed or invalid requestId rejected.", traceId },
          { status: 409 }
        );
      }
    }

    if (body?.action === "rollback") {
      if (session.role !== "coordinator") {
        return NextResponse.json(
          { success: false, error: "Forbidden: coordinator role required for rollback.", traceId },
          { status: 403 }
        );
      }
      const targetVersion = Number(body?.targetVersion);
      if (!Number.isInteger(targetVersion) || targetVersion < 1) {
        return NextResponse.json({ success: false, error: "Invalid targetVersion.", traceId }, { status: 400 });
      }
      const updated = rollbackStage7Review({
        coordinate,
        targetVersion,
        actor: session.reviewerId,
      });
      return NextResponse.json({ success: true, record: updated, traceId });
    }

    if (
      body?.reviewRole !== undefined &&
      body.reviewRole !== "primary" &&
      body.reviewRole !== "second" &&
      body.reviewRole !== "resolution"
    ) {
      return NextResponse.json({ success: false, error: "Invalid reviewRole.", traceId }, { status: 400 });
    }
    const reviewRole: "primary" | "second" | "resolution" = body?.reviewRole || "primary";

    if (reviewRole === "resolution" && session.role !== "coordinator") {
      return NextResponse.json(
        { success: false, error: "Forbidden: coordinator role required for disagreement resolution.", traceId },
        { status: 403 }
      );
    }

    if (body?.requestedStatus !== undefined && !VALID_STATUSES.has(body.requestedStatus)) {
      return NextResponse.json({ success: false, error: "Invalid requestedStatus.", traceId }, { status: 400 });
    }
    const requestedStatus: Stage7ReviewStatus = body?.requestedStatus || "HUMAN_CORRECTED";

    const base = emptyJudgments();
    const rawJ = body?.judgments;
    if (!rawJ || typeof rawJ !== "object" || Array.isArray(rawJ)) {
      return NextResponse.json({ success: false, error: "judgments object is required.", traceId }, { status: 400 });
    }
    const judgments: Stage7JudgmentFields = {
      wordSegmentation: String(rawJ.wordSegmentation ?? base.wordSegmentation),
      contextualWordMeanings: String(rawJ.contextualWordMeanings ?? base.contextualWordMeanings),
      posAndVibhakti: String(rawJ.posAndVibhakti ?? base.posAndVibhakti),
      vacanaLakaraPurusha: String(rawJ.vacanaLakaraPurusha ?? base.vacanaLakaraPurusha),
      sandhiAndSamasa: String(rawJ.sandhiAndSamasa ?? base.sandhiAndSamasa),
      subjectPredicateObject: String(rawJ.subjectPredicateObject ?? base.subjectPredicateObject),
      karakaRelationships: String(rawJ.karakaRelationships ?? base.karakaRelationships),
      completeSentenceMeaning: String(rawJ.completeSentenceMeaning ?? base.completeSentenceMeaning),
      anvaya: String(rawJ.anvaya ?? base.anvaya),
      contextualReferences: String(rawJ.contextualReferences ?? base.contextualReferences),
    };

    const hasHumanContent = Object.values(judgments).some((v) => v.trim().length > 0);
    if (
      (requestedStatus === "HUMAN_CORRECTED" || requestedStatus === "INDEPENDENTLY_VERIFIED") &&
      !hasHumanContent
    ) {
      return NextResponse.json(
        { success: false, error: "At least one judgment field is required for HUMAN_CORRECTED or INDEPENDENTLY_VERIFIED.", traceId },
        { status: 400 }
      );
    }

    const evidenceAndNotes = String(body?.evidenceAndNotes || "").trim();
    if (
      (requestedStatus === "HUMAN_CORRECTED" ||
        requestedStatus === "INDEPENDENTLY_VERIFIED" ||
        reviewRole === "resolution") &&
      !evidenceAndNotes
    ) {
      return NextResponse.json(
        { success: false, error: "evidenceAndNotes is required for corrections, verification, or resolution.", traceId },
        { status: 400 }
      );
    }

    const baseAnn = emptyFieldAnnotations();
    if (body?.fieldAnnotations !== undefined && (typeof body.fieldAnnotations !== "object" || body.fieldAnnotations === null || Array.isArray(body.fieldAnnotations))) {
      return NextResponse.json({ success: false, error: "Invalid fieldAnnotations object.", traceId }, { status: 400 });
    }
    const rawAnn = body?.fieldAnnotations || {};
    const fieldAnnotations = { ...baseAnn } as Stage7FieldAnnotations;
    for (const key of Object.keys(baseAnn) as Array<keyof Stage7JudgmentFields>) {
      const src = rawAnn[key];
      if (src !== undefined) {
        if (typeof src !== "object" || src === null || Array.isArray(src)) {
          return NextResponse.json({ success: false, error: `Invalid annotation for field ${key}.`, traceId }, { status: 400 });
        }
        if (src.verdict !== undefined && !VALID_VERDICTS.has(src.verdict)) {
          return NextResponse.json({ success: false, error: `Invalid verdict value for field ${key}.`, traceId }, { status: 400 });
        }
        if (src.confidence !== undefined && !VALID_CONFIDENCES.has(src.confidence)) {
          return NextResponse.json({ success: false, error: `Invalid confidence value for field ${key}.`, traceId }, { status: 400 });
        }
        if (src.uncertain !== undefined && typeof src.uncertain !== "boolean") {
          return NextResponse.json({ success: false, error: `Invalid uncertain flag for field ${key}.`, traceId }, { status: 400 });
        }
        const conf: Stage7FieldConfidence = src.confidence ?? "";
        const verdict: Stage7FieldVerdict = src.verdict ?? "";
        fieldAnnotations[key] = {
          verdict,
          evidenceRef: String(src.evidenceRef ?? ""),
          confidence: conf,
          uncertain: Boolean(src.uncertain) || conf === "uncertain" || verdict === "UNCERTAIN",
          uncertaintyNote: String(src.uncertaintyNote ?? ""),
        };
      }
    }

    const updated = submitStage7Review({
      coordinate,
      reviewRole,
      reviewerId: session.reviewerId,
      judgments,
      fieldAnnotations,
      evidenceAndNotes,
      requestedStatus,
      authMethod: "local_passcode_verified",
    });

    return NextResponse.json({ success: true, record: updated, traceId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to save Stage 7 review.";
    if (msg.includes("not found")) {
      return NextResponse.json({ success: false, error: msg, traceId }, { status: 404 });
    }
    if (msg.includes("different reviewerId")) {
      return NextResponse.json({ success: false, error: msg, traceId }, { status: 409 });
    }
    if (msg.includes("Disagreement resolution requires")) {
      return NextResponse.json({ success: false, error: msg, traceId }, { status: 400 });
    }
    console.error(`[${traceId}] /api/stage7-review POST error:`, err);
    return NextResponse.json({ success: false, error: "Unable to save Stage 7 review.", traceId }, { status: 500 });
  }
}
