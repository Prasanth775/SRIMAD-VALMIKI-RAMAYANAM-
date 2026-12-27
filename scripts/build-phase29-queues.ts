import fs from "node:fs";
import path from "node:path";
import { analyzeMorphology } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { loadExpertReviews } from "../lib/offline-telugu-semantic-engine/expert-review-store";

const ROOT = process.cwd();
const AUDIT_PATH = path.join(ROOT, "reports", "phase28-independent-audit", "audit_100_shlokas.json");
const OUT_DIR = path.join(ROOT, "reports", "phase29-expert-guided-recovery");

const ERROR_PRIORITY: Record<string, number> = {
  WRONG_SUBJECT: 1,
  WRONG_ACTION: 2,
  WRONG_NEGATION: 3,
  WRONG_OBJECT: 4,
  WRONG_SIMILE: 5,
  INCOMPLETE_MEANING: 6,
  WRONG_COMPOUND_MEANING: 7,
};

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, "utf-8"));
  const items = audit.items as Array<any>;
  const existingReviews = loadExpertReviews();

  const teluguPackets: Array<Record<string, unknown>> = [];
  const englishPackets: Array<Record<string, unknown>> = [];
  const vocabGroups = new Map<
    string,
    {
      token: string;
      occurrences: number;
      coordinates: string[];
      dhatu: string | null;
      morphologicalForm: string;
      vibhakti: number | null;
      number: string | null;
      existingDictionaryEvidence: string | null;
      humanConfirmedTe: null;
      humanConfirmedEn: null;
    }
  >();

  let wrongSubjSamples = 0;

  for (const item of items) {
    const teErrs = item.telugu?.detectedErrors || [];
    const enErrs = item.english?.detectedErrors || [];

    const bestPriority = (errs: Array<{ code: string }>) => {
      let minP = 99;
      for (const e of errs) {
        const p = ERROR_PRIORITY[e.code] ?? 50;
        if (p < minP) minP = p;
      }
      return minP;
    };

    const tePrio = bestPriority(teErrs);
    const enPrio = bestPriority(enErrs);

    if (wrongSubjSamples < 6 && teErrs.some((e: any) => e.code === "WRONG_SUBJECT" || e.code === "WRONG_ACTION")) {
      wrongSubjSamples++;
      console.log(
        `Sample ${item.coordinate}: subj=${item.subject?.sanskrit}(${item.subject?.te}/${item.subject?.en}) | act=${item.action?.sanskrit}(${item.action?.te}/${item.action?.en}) | errs=${teErrs.map((e: any) => e.code).join(",")}`
      );
    }

    const rev = existingReviews[item.coordinate];
    if (teErrs.length > 0 || item.telugu?.verificationProvenance === "NOT_INDEPENDENTLY_VERIFIED") {
      teluguPackets.push({
        coordinate: item.coordinate,
        kandaName: item.kandaName,
        priorityRank: tePrio,
        sourceSanskrit: item.sourceSanskrit,
        existingAiTelugu: item.telugu?.meaning || "",
        existingAiEnglish: item.english?.meaning || "",
        suspectedErrors: teErrs,
        semanticGraphSummary: {
          subject: item.subject,
          action: item.action,
          object: item.object,
          anvaya: item.anvaya,
          unresolvedAmbiguities: item.unresolvedAmbiguities,
        },
        proposedCorrection: rev?.correctedTe || "",
        reviewerIdentity: rev?.reviewer || "",
        grammaticalJustification: rev?.grammaticalNotes || "",
        approvalStatus: rev?.approvalStatus || "pending",
        revisionHistory: rev?.revisionHistory || [],
      });
    }

    if (enErrs.length > 0 || item.english?.verificationProvenance === "NOT_INDEPENDENTLY_VERIFIED") {
      englishPackets.push({
        coordinate: item.coordinate,
        kandaName: item.kandaName,
        priorityRank: enPrio,
        sourceSanskrit: item.sourceSanskrit,
        existingAiTelugu: item.telugu?.meaning || "",
        existingAiEnglish: item.english?.meaning || "",
        suspectedErrors: enErrs,
        semanticGraphSummary: {
          subject: item.subject,
          action: item.action,
          object: item.object,
          anvaya: item.anvaya,
          unresolvedAmbiguities: item.unresolvedAmbiguities,
        },
        proposedCorrection: rev?.correctedEn || "",
        reviewerIdentity: rev?.reviewer || "",
        grammaticalJustification: rev?.grammaticalNotes || "",
        approvalStatus: rev?.approvalStatus || "pending",
        revisionHistory: rev?.revisionHistory || [],
      });
    }

    for (const amb of item.unresolvedAmbiguities || []) {
      if (amb.reason !== "missing_lexical_meaning") continue;
      const tok = String(amb.token || "").trim();
      if (!tok) continue;
      const existing = vocabGroups.get(tok);
      if (existing) {
        existing.occurrences++;
        if (!existing.coordinates.includes(item.coordinate)) existing.coordinates.push(item.coordinate);
      } else {
        const morph = analyzeMorphology(tok, tok);
        const bm = morph.bestMorph;
        vocabGroups.set(tok, {
          token: tok,
          occurrences: 1,
          coordinates: [item.coordinate],
          dhatu: bm?.dhatu || null,
          morphologicalForm: bm?.pos || "unknown",
          vibhakti: bm?.vibhakti ?? null,
          number: bm?.number || null,
          existingDictionaryEvidence: morph.enMeaning || morph.teMeaning || null,
          humanConfirmedTe: null,
          humanConfirmedEn: null,
        });
      }
    }
  }

  teluguPackets.sort((a: any, b: any) => a.priorityRank - b.priorityRank);
  englishPackets.sort((a: any, b: any) => a.priorityRank - b.priorityRank);
  const vocabList = Array.from(vocabGroups.values()).sort((a, b) => b.occurrences - a.occurrences);

  fs.writeFileSync(
    path.join(OUT_DIR, "phase29_correction_queue.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalSourceAuditItems: items.length,
        teluguPacketCount: teluguPackets.length,
        englishPacketCount: englishPackets.length,
        teluguPackets,
        englishPackets,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "phase29_vocabulary_recovery.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        uniqueMissingTokens: vocabList.length,
        totalOccurrences: vocabList.reduce((acc, v) => acc + v.occurrences, 0),
        tokens: vocabList,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "phase29_expert_review_status.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalRecordsInQueue: items.length,
        approvedTeluguReviews: teluguPackets.filter((p: any) => p.approvalStatus === "approved").length,
        approvedEnglishReviews: englishPackets.filter((p: any) => p.approvalStatus === "approved").length,
        pendingTeluguReviews: teluguPackets.filter((p: any) => p.approvalStatus === "pending").length,
        pendingEnglishReviews: englishPackets.filter((p: any) => p.approvalStatus === "pending").length,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log(
    `Phase 29 Queues built: TE=${teluguPackets.length}, EN=${englishPackets.length}, UniqueMissingTokens=${vocabList.length}`
  );
}

main();
