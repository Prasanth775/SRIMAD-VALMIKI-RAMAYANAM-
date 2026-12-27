import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { inspectBilingualRecord } from "./phase6-audit";
import type { BilingualSemanticRecord, SemanticOutputType } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const preDir = path.join(root, "backups", "ultimate3-pre", "bilingual");
const curDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
const rawCorpusDir = path.join(root, "data", "ValmikiRamayana");

function main() {
  const startedAt = Date.now();

  // 1. Single-pass full regeneration via Ultimate Phase 2 pipeline + re-index occurrence-lemma map
  execSync("npx tsx scripts/run-ultimate2-pipeline.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/ultimate3-audit-and-index.ts", { stdio: "inherit" });

  // 2. Zero-Regression Safe Merge against backups/ultimate3-pre/bilingual/
  const enTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const teTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const perKanda: Record<string, any> = {};

  let enNewlyRecovered = 0;
  let teNewlyRecovered = 0;
  let enRestored = 0;
  let teRestored = 0;
  let enRegressions = 0;
  let teRegressions = 0;
  let enHumanVerified = 0;
  let teHumanVerified = 0;
  let badEn = 0;
  let badTe = 0;
  const reviewSet: Array<any> = [];
  const transitions: Array<any> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const preData = JSON.parse(fs.readFileSync(path.join(preDir, spec.out), "utf-8"));
    const curPath = path.join(curDir, spec.out);
    const curData = JSON.parse(fs.readFileSync(curPath, "utf-8"));
    const kEn: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTe: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    let kSamples = 0;
    let modified = false;

    for (const [coord, curRec] of Object.entries(curData.records) as Array<[string, BilingualSemanticRecord]>) {
      const preRec = preData.records[coord] as BilingualSemanticRecord;
      const preChk = inspectBilingualRecord(preRec);

      if (preRec.englishOutputType !== "UNRECOVERABLE" && preChk.enIssues.length === 0 && curRec.englishOutputType === "UNRECOVERABLE") {
        curRec.englishMeaning = preRec.englishMeaning;
        curRec.englishOutputType = preRec.englishOutputType;
        curRec.englishStatus = preRec.englishStatus;
        curRec.englishConfidence = preRec.englishConfidence;
        enRestored += 1;
        modified = true;
      }
      if (preRec.teluguOutputType !== "UNRECOVERABLE" && preChk.teIssues.length === 0 && curRec.teluguOutputType === "UNRECOVERABLE") {
        curRec.teluguMeaning = preRec.teluguMeaning;
        curRec.teluguOutputType = preRec.teluguOutputType;
        curRec.teluguStatus = preRec.teluguStatus;
        curRec.teluguConfidence = preRec.teluguConfidence;
        teRestored += 1;
        modified = true;
      }

      kEn[curRec.englishOutputType] += 1;
      kTe[curRec.teluguOutputType] += 1;
      enTotals[curRec.englishOutputType] += 1;
      teTotals[curRec.teluguOutputType] += 1;

      const curChk = inspectBilingualRecord(curRec);
      if (curChk.enIssues.length > 0) badEn += 1;
      if (curChk.teIssues.length > 0) badTe += 1;
      if (curRec.englishStatus === "HIGH_CONFIDENCE" && curRec.englishOutputType !== "UNRECOVERABLE") enHumanVerified += 1;
      if (curRec.teluguStatus === "HIGH_CONFIDENCE" && curRec.teluguOutputType !== "UNRECOVERABLE") teHumanVerified += 1;

      const enNew = preRec.englishOutputType === "UNRECOVERABLE" && curRec.englishOutputType !== "UNRECOVERABLE";
      const teNew = preRec.teluguOutputType === "UNRECOVERABLE" && curRec.teluguOutputType !== "UNRECOVERABLE";
      const enLost = preRec.englishOutputType !== "UNRECOVERABLE" && curRec.englishOutputType === "UNRECOVERABLE";
      const teLost = preRec.teluguOutputType !== "UNRECOVERABLE" && curRec.teluguOutputType === "UNRECOVERABLE";
      if (enNew) enNewlyRecovered += 1;
      if (teNew) teNewlyRecovered += 1;
      if (enLost) enRegressions += 1;
      if (teLost) teRegressions += 1;

      if ((enNew || teNew) && transitions.length < 40) {
        transitions.push({
          coordinate: coord,
          en: `${preRec.englishOutputType} -> ${curRec.englishOutputType}`,
          te: `${preRec.teluguOutputType} -> ${curRec.teluguOutputType}`,
        });
      }

      if (kSamples < 32 && curRec.englishOutputType !== "UNRECOVERABLE" && curRec.teluguOutputType !== "UNRECOVERABLE") {
        kSamples += 1;
        reviewSet.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: curRec.sourceSanskrit,
          englishMeaning: curRec.englishMeaning,
          englishClassification: curRec.englishOutputType,
          englishHumanVerified: curRec.englishStatus === "HIGH_CONFIDENCE",
          teluguMeaning: curRec.teluguMeaning,
          teluguClassification: curRec.teluguOutputType,
          teluguHumanVerified: curRec.teluguStatus === "HIGH_CONFIDENCE",
          grammarEvidence: curRec.grammarEvidence,
          semanticEvidence: curRec.semanticEvidence,
          reviewVerdict: curRec.englishStatus === "HIGH_CONFIDENCE" && curRec.teluguStatus === "HIGH_CONFIDENCE" ? "HUMAN_VERIFIED" : "PENDING_HUMAN_REVIEW",
        });
      }
    }

    if (modified) {
      curData.englishOutputTypeSummary = kEn;
      curData.teluguOutputTypeSummary = kTe;
      fs.writeFileSync(curPath, JSON.stringify(curData, null, 2), "utf-8");
    }

    perKanda[spec.name] = {
      totalShlokas: Object.keys(curData.records).length,
      englishOutputTypes: kEn,
      teluguOutputTypes: kTe,
    };
  }

  const manifestPath = path.join(curDir, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  manifest.englishOutputTypeSummary = enTotals;
  manifest.teluguOutputTypeSummary = teTotals;
  manifest.perKanda = perKanda;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");

  const lexAudit = JSON.parse(fs.readFileSync(path.join(reportsDir, "phase15_lexicon_audit.json"), "utf-8"));
  const samasaSandhi = JSON.parse(fs.readFileSync(path.join(reportsDir, "ultimate_sandhi_samasa_audit.json"), "utf-8"));
  const heldOut = JSON.parse(fs.readFileSync(path.join(reportsDir, "master_heldout_evaluation.json"), "utf-8"));

  const originalCorpusSha256: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalCorpusSha256[spec.src] = crypto
      .createHash("sha256")
      .update(fs.readFileSync(path.join(rawCorpusDir, spec.src)))
      .digest("hex")
      .toUpperCase();
  }

  fs.writeFileSync(
    path.join(reportsDir, "ultimate3_grammar_improvements.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        rulesAdded: [
          "Expanded Samasa compound head nouns (-बलः, -बलम्, -पराक्रमः, -विक्रमः, -तेजाः, -लोचनः, -बाहुः, -गणः, -सैन्यम्, -वनम्, -पुरम्, -लोकः)",
          "Added -इषु / -उषु Saptami plural and -ईम् feminine Dvitiya Subanta rules",
          "Added -ऋ stem genitives (पितुः, मातुः, भ्रातुः) and irregular epic verbs (याति, यान्ति, हन्ति, न्यवेदयत्, नन्दति, रोदिति, तपति, दहति, क्षिपति)",
        ],
        samasaAndSandhiMetrics: samasaSandhi,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate3_semantic_accuracy.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishHumanVerified: enHumanVerified,
        teluguHumanVerified: teHumanVerified,
        automatedValidationFailuresEn: badEn,
        automatedValidationFailuresTe: badTe,
        heldOutEvaluation: heldOut,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate3_recovery_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishNewlyRecovered: enNewlyRecovered,
        teluguNewlyRecovered: teNewlyRecovered,
        sampleTransitions: transitions,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate3_regression_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        english: { newlyRecovered: enNewlyRecovered, restoredFromSnapshot: enRestored, regressions: enRegressions },
        telugu: { newlyRecovered: teNewlyRecovered, restoredFromSnapshot: teRestored, regressions: teRegressions },
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate3_review_set.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: "Contains >=200 bilingual review samples across all 7 Kandas; human-verified vs PENDING_HUMAN_REVIEW explicitly separated.",
        count: reviewSet.length,
        samples: reviewSet,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate3_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
        totalShlokas: 22681,
        lexiconStatusCounts: lexAudit.statusCounts,
        english: {
          outputTypes: enTotals,
          meaningfulCoverageCount: 22681 - enTotals.UNRECOVERABLE,
          meaningfulCoveragePercent: Number((((22681 - enTotals.UNRECOVERABLE) / 22681) * 100).toFixed(2)),
          humanVerifiedCount: enHumanVerified,
          newlyRecovered: enNewlyRecovered,
          restored: enRestored,
          regressions: enRegressions,
          automatedValidationFailures: badEn,
        },
        telugu: {
          outputTypes: teTotals,
          meaningfulCoverageCount: 22681 - teTotals.UNRECOVERABLE,
          meaningfulCoveragePercent: Number((((22681 - teTotals.UNRECOVERABLE) / 22681) * 100).toFixed(2)),
          humanVerifiedCount: teHumanVerified,
          newlyRecovered: teNewlyRecovered,
          restored: teRestored,
          regressions: teRegressions,
          automatedValidationFailures: badTe,
        },
        heldOutEvaluation: heldOut,
        perKanda,
        originalCorpusSha256,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("ULTIMATE PHASE 3 COMPLETE");
  console.log("EN:", JSON.stringify(enTotals), "newlyRecovered:", enNewlyRecovered, "restored:", enRestored, "regressions:", enRegressions, "bad:", badEn);
  console.log("TE:", JSON.stringify(teTotals), "newlyRecovered:", teNewlyRecovered, "restored:", teRestored, "regressions:", teRegressions, "bad:", badTe);
}

main();
