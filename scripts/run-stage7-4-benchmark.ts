import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import {
  loadStage7Reviews,
  selectFirst10BatchCoordinates,
  type Stage7ReviewRecord,
  type Stage7ReviewStatus,
} from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage7.4-first-10-validation");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function tokenOverlapRatio(a: string, b: string): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .split(/[\s,;|→।॥]+/)
      .map((t) => t.trim())
      .filter(Boolean);
  const ta = new Set(norm(a));
  const tb = new Set(norm(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let hits = 0;
  for (const t of Array.from(ta)) if (tb.has(t)) hits++;
  return Number((hits / Math.max(ta.size, tb.size)).toFixed(4));
}

function evaluateRecordAgainstHuman(rec: Stage7ReviewRecord) {
  const pred = (rec.originalModelPrediction || {}) as any;
  const human = rec.primaryReview?.judgments;
  if (!human) return null;

  const predWords = Array.isArray(pred.tokens) ? pred.tokens.map((t: any) => t.normalized).join(" ") : "";
  const predPos = Array.isArray(pred.tokens)
    ? pred.tokens.map((t: any) => `${t.normalized}:${t.pos}${t.vibhakti ? `:v${t.vibhakti}` : ""}`).join(" ")
    : "";
  const predSvo = [
    pred.mainSentence?.subject?.token || "",
    pred.mainSentence?.mainVerb?.token || "",
    pred.mainSentence?.object?.token || "",
  ]
    .filter(Boolean)
    .join(" ");
  const predAnvaya = Array.isArray(pred.anvaya?.primary) ? pred.anvaya.primary.join(" ") : "";

  return {
    coordinate: rec.coordinate,
    kandaName: rec.kandaName,
    wordLevelAccuracy: tokenOverlapRatio(predWords, human.wordSegmentation),
    grammarAccuracy: tokenOverlapRatio(predPos, `${human.posAndVibhakti} ${human.sandhiAndSamasa}`),
    sentenceMeaningAccuracy: tokenOverlapRatio(predSvo, `${human.subjectPredicateObject} ${human.completeSentenceMeaning}`),
    anvayaAccuracy: tokenOverlapRatio(predAnvaya, human.anvaya),
  };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const recordsMap = loadStage7Reviews();
  const first10Coords = selectFirst10BatchCoordinates(recordsMap);
  const first10 = first10Coords.map((c) => recordsMap[c]).filter(Boolean);

  const statusCounts: Record<Stage7ReviewStatus, number> = {
    PENDING: 0,
    IN_REVIEW: 0,
    HUMAN_CORRECTED: 0,
    INDEPENDENTLY_VERIFIED: 0,
    DISPUTED: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };
  const perKandaStatus: Record<string, { total: number; pending: number; verified: number; disputed: number; corrected: number }> = {};

  for (const r of first10) {
    statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    const k = (perKandaStatus[r.kandaName] ??= { total: 0, pending: 0, verified: 0, disputed: 0, corrected: 0 });
    k.total++;
    if (r.status === "PENDING") k.pending++;
    if (r.status === "INDEPENDENTLY_VERIFIED") k.verified++;
    if (r.status === "DISPUTED") k.disputed++;
    if (r.status === "HUMAN_CORRECTED") k.corrected++;
  }

  const verifiedRecords = first10.filter((r) => r.status === "INDEPENDENTLY_VERIFIED");
  const evaluated = verifiedRecords
    .map(evaluateRecordAgainstHuman)
    .filter((x): x is NonNullable<ReturnType<typeof evaluateRecordAgainstHuman>> => x !== null);

  const avg = (vals: number[]) =>
    vals.length === 0 ? null : Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(4));

  const perKandaMetrics: Record<string, unknown> = {};
  for (const [kanda, counts] of Object.entries(perKandaStatus)) {
    const kEval = evaluated.filter((e) => e.kandaName === kanda);
    perKandaMetrics[kanda] = {
      ...counts,
      evaluatedSampleSize: kEval.length,
      wordLevelAccuracy: avg(kEval.map((e) => e.wordLevelAccuracy)),
      grammarAccuracy: avg(kEval.map((e) => e.grammarAccuracy)),
      sentenceMeaningAccuracy: avg(kEval.map((e) => e.sentenceMeaningAccuracy)),
      anvayaAccuracy: avg(kEval.map((e) => e.anvayaAccuracy)),
    };
  }

  const kandaHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    kandaHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const now = new Date().toISOString();

  fs.writeFileSync(
    path.join(OUT_DIR, "first-10-review-status.json"),
    JSON.stringify(
      {
        generatedAt: now,
        totalFirstBatch: first10.length,
        totalQueue: Object.keys(recordsMap).length,
        statusCounts,
        perKandaStatus,
        items: first10.map((r) => ({
          coordinate: r.coordinate,
          kandaName: r.kandaName,
          status: r.status,
          hasPrimaryReview: Boolean(r.primaryReview),
          hasSecondReview: Boolean(r.secondReview),
          disagreementDetected: r.disagreementDetected,
          versionCount: r.versionHistory.length,
        })),
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "human-approved-reference-report.json"),
    JSON.stringify(
      {
        generatedAt: now,
        verifiedCount: verifiedRecords.length,
        pendingCount: statusCounts.PENDING,
        note:
          verifiedRecords.length === 0
            ? "No real-world human Sanskrit experts have submitted and independently approved reviews yet. All 10 records remain PENDING."
            : `${verifiedRecords.length} independently verified human gold references recorded.`,
        references: verifiedRecords,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "stage5-vs-human-comparison.json"),
    JSON.stringify(
      {
        generatedAt: now,
        evaluationState:
          evaluated.length === 0 ? "AWAITING_REAL_HUMAN_EXPERT_REVIEWS" : "COMPUTED_ON_INDEPENDENTLY_VERIFIED_ONLY",
        sampleSize: first10.length,
        verifiedCount: evaluated.length,
        unreviewedCount: statusCounts.PENDING,
        metrics:
          evaluated.length === 0
            ? null
            : {
                wordLevelAccuracy: avg(evaluated.map((e) => e.wordLevelAccuracy)),
                grammarAccuracy: avg(evaluated.map((e) => e.grammarAccuracy)),
                sentenceMeaningAccuracy: avg(evaluated.map((e) => e.sentenceMeaningAccuracy)),
                anvayaAccuracy: avg(evaluated.map((e) => e.anvayaAccuracy)),
              },
        perKanda: perKandaMetrics,
        perShloka: evaluated,
        originalKandaSha256: kandaHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  const md = `# Stage 7.4 — First 10 Shlokas: Real Human Sanskrit Validation

**Generated:** ${now}  
**First Batch Size:** ${first10.length} shlokas (from 210 total queue)  
**Evaluation State:** ${evaluated.length === 0 ? "AWAITING_REAL_HUMAN_EXPERT_REVIEWS" : "COMPUTED_ON_INDEPENDENTLY_VERIFIED_ONLY"}

---

## 1. Implemented Workflow vs Actual Human-Verified Results
- **Implemented & Secured Workflow (Ready for Experts):**
  - \`/sanskrit-review\` displays all 10 balanced first-batch shlokas (\`FIRST_10\` filter) with original Sanskrit + word segmentation, Stage 5 unverified hypothesis + warning banner, 10 editable judgment fields with per-field \`evidenceRef\`, \`confidence\`, \`uncertain\`, and \`uncertaintyNote\`, local \`scrypt\`+\`HttpOnly\` session authentication, independent second-reviewer enforcement, coordinator-only disagreement resolution/rollback, and immutable version history.
- **Actual Human-Verified Results (Observed State):**
  - **INDEPENDENTLY_VERIFIED:** ${statusCounts.INDEPENDENTLY_VERIFIED}
  - **HUMAN_CORRECTED:** ${statusCounts.HUMAN_CORRECTED}
  - **DISPUTED:** ${statusCounts.DISPUTED}
  - **IN_REVIEW:** ${statusCounts.IN_REVIEW}
  - **INSUFFICIENT_EVIDENCE:** ${statusCounts.INSUFFICIENT_EVIDENCE}
  - **PENDING:** ${statusCounts.PENDING}
  - No synthetic human annotations or approvals were fabricated. Because actual human experts have not yet submitted reviews, benchmark accuracy metrics remain \`null\` (\`verifiedCount: 0\`, \`unreviewedCount: ${statusCounts.PENDING}\`).

---

## 2. First 10 Balanced Shlokas Status
${first10.map((r, i) => `- **#${i + 1} ${r.coordinate}** (${r.kandaName}) — Status: \`${r.status}\``).join("\n")}
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage7.4-final-summary.md"), md, "utf-8");

  console.log(
    `Stage 7.4 Report Generated: First10=${first10.length} | Verified=${verifiedRecords.length}, Pending=${statusCounts.PENDING}, TotalQueue=${Object.keys(recordsMap).length}`
  );
}

main();
