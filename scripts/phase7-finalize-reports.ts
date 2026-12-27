import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { inspectBilingualRecord } from "./phase6-audit";
import type { BilingualSemanticRecord, SemanticOutputType } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const preDir = path.join(root, "backups", "phase7-pre-upgrade", "bilingual");
const curDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
const rawCorpusDir = path.join(root, "data", "ValmikiRamayana");

function main() {
  const enTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const teTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const perKanda: Record<string, any> = {};

  let newlyRecoveredEn = 0;
  let newlyRecoveredTe = 0;
  let preservedVerifiedEn = 0;
  let preservedVerifiedTe = 0;
  let demotedEn = 0;
  let demotedTe = 0;
  let badEn = 0;
  let badTe = 0;
  const recoveredExamples: Array<any> = [];
  const goldManualReviewSet: Array<any> = [];
  const mandatoryCoords = new Set(["1.1.1", "1.1.2", "1.1.3", "1.1.8", "5.1.1", "7.1.5"]);

  for (const spec of KANDA_CORPUS_SPECS) {
    const preData = JSON.parse(fs.readFileSync(path.join(preDir, spec.out), "utf-8"));
    const curData = JSON.parse(fs.readFileSync(path.join(curDir, spec.out), "utf-8"));

    const kEn: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTe: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    let kRecExamples = 0;

    for (const [coord, curRec] of Object.entries(curData.records) as Array<[string, BilingualSemanticRecord]>) {
      const preRec = preData.records[coord] as BilingualSemanticRecord;
      kEn[curRec.englishOutputType] += 1;
      kTe[curRec.teluguOutputType] += 1;
      enTotals[curRec.englishOutputType] += 1;
      teTotals[curRec.teluguOutputType] += 1;

      const check = inspectBilingualRecord(curRec);
      if (check.enIssues.length > 0) badEn += 1;
      if (check.teIssues.length > 0) badTe += 1;

      if (curRec.englishStatus === "HIGH_CONFIDENCE" && curRec.englishOutputType !== "UNRECOVERABLE") preservedVerifiedEn += 1;
      if (curRec.teluguStatus === "HIGH_CONFIDENCE" && curRec.teluguOutputType !== "UNRECOVERABLE") preservedVerifiedTe += 1;

      const enRecoveredNow = preRec.englishOutputType === "UNRECOVERABLE" && curRec.englishOutputType !== "UNRECOVERABLE";
      const teRecoveredNow = preRec.teluguOutputType === "UNRECOVERABLE" && curRec.teluguOutputType !== "UNRECOVERABLE";
      if (enRecoveredNow) newlyRecoveredEn += 1;
      if (teRecoveredNow) newlyRecoveredTe += 1;

      if (preRec.englishOutputType !== "UNRECOVERABLE" && curRec.englishOutputType === "UNRECOVERABLE") demotedEn += 1;
      if (preRec.teluguOutputType !== "UNRECOVERABLE" && curRec.teluguOutputType === "UNRECOVERABLE") demotedTe += 1;

      if ((enRecoveredNow || teRecoveredNow) && kRecExamples < 10) {
        recoveredExamples.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: curRec.sourceSanskrit,
          beforeEnglishType: preRec.englishOutputType,
          afterEnglishType: curRec.englishOutputType,
          afterEnglish: curRec.englishMeaning,
          beforeTeluguType: preRec.teluguOutputType,
          afterTeluguType: curRec.teluguOutputType,
          afterTelugu: curRec.teluguMeaning,
        });
        kRecExamples += 1;
      }

      if (mandatoryCoords.has(coord) || (goldManualReviewSet.length < 70 && curRec.englishStatus === "HIGH_CONFIDENCE")) {
        goldManualReviewSet.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: curRec.sourceSanskrit,
          englishMeaning: curRec.englishMeaning,
          englishOutputType: curRec.englishOutputType,
          englishHumanVerified: curRec.englishStatus === "HIGH_CONFIDENCE",
          teluguMeaning: curRec.teluguMeaning,
          teluguOutputType: curRec.teluguOutputType,
          teluguHumanVerified: curRec.teluguStatus === "HIGH_CONFIDENCE",
        });
      }
    }

    perKanda[spec.name] = {
      totalShlokas: Object.keys(curData.records).length,
      englishOutputTypes: kEn,
      teluguOutputTypes: kTe,
    };
  }

  const originalCorpusSha256: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    const rawBuf = fs.readFileSync(path.join(rawCorpusDir, spec.src));
    originalCorpusSha256[spec.src] = crypto.createHash("sha256").update(rawBuf).digest("hex").toUpperCase();
  }

  fs.writeFileSync(
    path.join(reportsDir, "phase7_sanskrit_understanding_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        upgradesApplied: [
          "Added accusative -म् + finite verb sandhi splitting (-मब्रवीत्, -मुवाच, -मपश्यत्, -मगच्छत्, -माह, -त्युवाच, -त्यब्रवीत्)",
          "Added core Sanskrit relative/demonstrative pronouns (यः, ये, तान्, तस्मिन्, यत्, येन, एते, केचित्, अयम्, मया, त्वया, तेन, तस्य)",
          "Added high-frequency verbs and participles (अपश्यत्, अगच्छत्, अभवन्, आसन्, अस्ति, सन्ति, भवति, गता, गतः, गते, कृता, स्थितः, प्राप्तः, निहत्य, हत्वा, आदाय) across both English and Telugu",
          "Maintained strict anti-context-leakage and place-vs-listener separation",
        ],
        totalShlokas: 22681,
        englishRecoverable: 22681 - enTotals.UNRECOVERABLE,
        teluguRecoverable: 22681 - teTotals.UNRECOVERABLE,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase7_english_quality_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        outputTypes: enTotals,
        humanVerifiedCount: preservedVerifiedEn,
        machineClassifiedCount: 22681 - enTotals.UNRECOVERABLE - preservedVerifiedEn,
        newlyRecoveredCount: newlyRecoveredEn,
        demotedCount: demotedEn,
        remainingAutomatedIssues: badEn,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase7_telugu_quality_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        outputTypes: teTotals,
        humanVerifiedCount: preservedVerifiedTe,
        machineClassifiedCount: 22681 - teTotals.UNRECOVERABLE - preservedVerifiedTe,
        newlyRecoveredCount: newlyRecoveredTe,
        demotedCount: demotedTe,
        remainingAutomatedIssues: badTe,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase7_recovered_examples.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        recoveredExampleCount: recoveredExamples.length,
        recoveredExamples,
        goldStandardReviewSet: goldManualReviewSet,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase7_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalShlokas: 22681,
        english: {
          outputTypes: enTotals,
          recoverable: 22681 - enTotals.UNRECOVERABLE,
          unrecoverable: enTotals.UNRECOVERABLE,
          newlyRecovered: newlyRecoveredEn,
          preservedHumanVerified: preservedVerifiedEn,
          demoted: demotedEn,
          remainingIssues: badEn,
        },
        telugu: {
          outputTypes: teTotals,
          recoverable: 22681 - teTotals.UNRECOVERABLE,
          unrecoverable: teTotals.UNRECOVERABLE,
          newlyRecovered: newlyRecoveredTe,
          preservedHumanVerified: preservedVerifiedTe,
          demoted: demotedTe,
          remainingIssues: badTe,
        },
        perKanda,
        originalCorpusSha256,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 7 FINAL REPORTS COMPLETE");
  console.log("EN:", JSON.stringify(enTotals), "newlyRecovered:", newlyRecoveredEn, "bad:", badEn);
  console.log("TE:", JSON.stringify(teTotals), "newlyRecovered:", newlyRecoveredTe, "bad:", badTe);
}

main();
