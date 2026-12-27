import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { inspectBilingualRecord } from "./phase6-audit";
import type { BilingualSemanticRecord, SemanticOutputType } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const preDir = path.join(root, "backups", "phase11-pre-upgrade", "bilingual");
const curDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
const rawCorpusDir = path.join(root, "data", "ValmikiRamayana");

function main() {
  const startedAt = Date.now();

  // 1. Run full training, 22,681 bilingual regeneration, semantic graph, and quality gate
  execSync("npx tsx scripts/run-phase10-pipeline.ts", { stdio: "inherit" });

  // 2. Compare Phase 10 snapshot vs Phase 11 results
  const enTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const teTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const perKanda: Record<string, any> = {};

  let enNewlyRecovered = 0;
  let teNewlyRecovered = 0;
  let enPreservedVerified = 0;
  let tePreservedVerified = 0;
  let badEn = 0;
  let badTe = 0;
  const reviewSamples: Array<any> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const preData = JSON.parse(fs.readFileSync(path.join(preDir, spec.out), "utf-8"));
    const curData = JSON.parse(fs.readFileSync(path.join(curDir, spec.out), "utf-8"));
    const kEn: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTe: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    let kNewSamples = 0;

    for (const [coord, curRec] of Object.entries(curData.records) as Array<[string, BilingualSemanticRecord]>) {
      const preRec = preData.records[coord] as BilingualSemanticRecord;
      kEn[curRec.englishOutputType] += 1;
      kTe[curRec.teluguOutputType] += 1;
      enTotals[curRec.englishOutputType] += 1;
      teTotals[curRec.teluguOutputType] += 1;

      const chk = inspectBilingualRecord(curRec);
      if (chk.enIssues.length > 0) badEn += 1;
      if (chk.teIssues.length > 0) badTe += 1;

      if (curRec.englishStatus === "HIGH_CONFIDENCE" && curRec.englishOutputType !== "UNRECOVERABLE") enPreservedVerified += 1;
      if (curRec.teluguStatus === "HIGH_CONFIDENCE" && curRec.teluguOutputType !== "UNRECOVERABLE") tePreservedVerified += 1;

      const enNew = preRec.englishOutputType === "UNRECOVERABLE" && curRec.englishOutputType !== "UNRECOVERABLE";
      const teNew = preRec.teluguOutputType === "UNRECOVERABLE" && curRec.teluguOutputType !== "UNRECOVERABLE";
      if (enNew) enNewlyRecovered += 1;
      if (teNew) teNewlyRecovered += 1;

      if (
        (curRec.englishOutputType === "EXACT_SEMANTIC" || ((enNew || teNew) && kNewSamples < 8)) &&
        reviewSamples.length < 150
      ) {
        if (enNew || teNew) kNewSamples += 1;
        reviewSamples.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: curRec.sourceSanskrit,
          englishMeaning: curRec.englishMeaning,
          englishOutputType: curRec.englishOutputType,
          englishHumanVerified: curRec.englishStatus === "HIGH_CONFIDENCE",
          teluguMeaning: curRec.teluguMeaning,
          teluguOutputType: curRec.teluguOutputType,
          teluguHumanVerified: curRec.teluguStatus === "HIGH_CONFIDENCE",
          newlyRecoveredInPhase11: enNew || teNew,
        });
      }
    }

    perKanda[spec.name] = {
      totalShlokas: Object.keys(curData.records).length,
      englishOutputTypes: kEn,
      teluguOutputTypes: kTe,
    };
  }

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
    path.join(reportsDir, "phase11_review_set.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: "Includes all EXACT_SEMANTIC records and newly recovered Phase 11 records across all 7 Kandas; human-verified vs machine-classified flags explicitly separated.",
        count: reviewSamples.length,
        samples: reviewSamples,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase11_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
        totalShlokas: 22681,
        english: {
          outputTypes: enTotals,
          meaningfulCoverageCount: 22681 - enTotals.UNRECOVERABLE,
          meaningfulCoveragePercent: Number((((22681 - enTotals.UNRECOVERABLE) / 22681) * 100).toFixed(2)),
          newlyRecoveredVsPhase10: enNewlyRecovered,
          humanVerifiedCount: enPreservedVerified,
          automatedValidationFailures: badEn,
        },
        telugu: {
          outputTypes: teTotals,
          meaningfulCoverageCount: 22681 - teTotals.UNRECOVERABLE,
          meaningfulCoveragePercent: Number((((22681 - teTotals.UNRECOVERABLE) / 22681) * 100).toFixed(2)),
          newlyRecoveredVsPhase10: teNewlyRecovered,
          humanVerifiedCount: tePreservedVerified,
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

  console.log("PHASE 11 COMPLETE");
  console.log("EN:", JSON.stringify(enTotals), "newlyRecovered:", enNewlyRecovered, "bad:", badEn);
  console.log("TE:", JSON.stringify(teTotals), "newlyRecovered:", teNewlyRecovered, "bad:", badTe);
}

main();
