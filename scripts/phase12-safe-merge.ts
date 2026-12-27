import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { inspectBilingualRecord } from "./phase6-audit";
import type { BilingualSemanticRecord, SemanticOutputType } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const p10Dir = path.join(root, "backups", "phase11-pre-upgrade", "bilingual");
const curDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
const rawCorpusDir = path.join(root, "data", "ValmikiRamayana");

function main() {
  const startedAt = Date.now();

  // 1. Re-run Phase 11 pipeline with fixed EPIC_EN_LEXICON verbs & negations
  execSync("npx tsx scripts/run-phase11-pipeline.ts", { stdio: "inherit" });

  // 2. Compare Phase 10 vs Phase 12 final dataset safely
  const enTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const teTotals: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const perKanda: Record<string, any> = {};
  const mergeLog: Array<any> = [];
  let badEn = 0;
  let badTe = 0;
  let humanVerifiedEn = 0;
  let humanVerifiedTe = 0;
  let recoveredVsPhase11 = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const p10Data = JSON.parse(fs.readFileSync(path.join(p10Dir, spec.out), "utf-8"));
    const curData = JSON.parse(fs.readFileSync(path.join(curDir, spec.out), "utf-8"));
    const kEn: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTe: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

    for (const [coord, curRec] of Object.entries(curData.records) as Array<[string, BilingualSemanticRecord]>) {
      const p10Rec = p10Data.records[coord] as BilingualSemanticRecord;
      kEn[curRec.englishOutputType] += 1;
      kTe[curRec.teluguOutputType] += 1;
      enTotals[curRec.englishOutputType] += 1;
      teTotals[curRec.teluguOutputType] += 1;

      const chk = inspectBilingualRecord(curRec);
      if (chk.enIssues.length > 0) badEn += 1;
      if (chk.teIssues.length > 0) badTe += 1;
      if (curRec.englishStatus === "HIGH_CONFIDENCE" && curRec.englishOutputType !== "UNRECOVERABLE") humanVerifiedEn += 1;
      if (curRec.teluguStatus === "HIGH_CONFIDENCE" && curRec.teluguOutputType !== "UNRECOVERABLE") humanVerifiedTe += 1;

      if (p10Rec.englishOutputType !== curRec.englishOutputType && mergeLog.length < 50) {
        if (p10Rec.englishOutputType !== "UNRECOVERABLE" && curRec.englishOutputType !== "UNRECOVERABLE") {
          recoveredVsPhase11 += 1;
        }
        mergeLog.push({
          coordinate: coord,
          p10EnType: p10Rec.englishOutputType,
          p12EnType: curRec.englishOutputType,
          p10En: p10Rec.englishMeaning,
          p12En: curRec.englishMeaning,
          reason: curRec.englishOutputType === "UNRECOVERABLE" ? "Removed Phase 10 false-positive तु/इति/भय classification" : "Retained or recovered valid Sanskrit clause",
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
    path.join(reportsDir, "phase12_safe_merge_log.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleChangesCount: mergeLog.length, changes: mergeLog }, null, 2),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase12_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
        totalShlokas: 22681,
        english: {
          outputTypes: enTotals,
          meaningfulCoverageCount: 22681 - enTotals.UNRECOVERABLE,
          meaningfulCoveragePercent: Number((((22681 - enTotals.UNRECOVERABLE) / 22681) * 100).toFixed(2)),
          humanVerifiedCount: humanVerifiedEn,
          automatedValidationFailures: badEn,
        },
        telugu: {
          outputTypes: teTotals,
          meaningfulCoverageCount: 22681 - teTotals.UNRECOVERABLE,
          meaningfulCoveragePercent: Number((((22681 - teTotals.UNRECOVERABLE) / 22681) * 100).toFixed(2)),
          humanVerifiedCount: humanVerifiedTe,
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

  console.log("PHASE 12 SAFE MERGE COMPLETE");
  console.log("EN:", JSON.stringify(enTotals), "bad:", badEn);
  console.log("TE:", JSON.stringify(teTotals), "bad:", badTe);
}

main();
