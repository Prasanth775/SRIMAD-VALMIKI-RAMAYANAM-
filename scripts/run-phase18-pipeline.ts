import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type {
  BilingualSemanticRecord,
  SargaContextState,
  ValidatedShlokaInput,
} from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE17_BACKUP_DIR = path.join(ROOT, "backups", "phase18-pre", "bilingual");
const PHASE18_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase18");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const REPORTS_DIR = path.join(ROOT, "reports", "phase18");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 18: ADVANCED SANSKRIT SEMANTIC UNDERSTANDING PIPELINE ===");
  fs.mkdirSync(PHASE18_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const enCounts: Record<string, number> = {
    COMPLETE_VERIFIED: 0,
    COMPLETE_HIGH_CONFIDENCE: 0,
    COMPLETE_REVIEW_REQUIRED: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    LEXICAL_FRAGMENT: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };
  const teCounts: Record<string, number> = {
    COMPLETE_VERIFIED: 0,
    COMPLETE_HIGH_CONFIDENCE: 0,
    COMPLETE_REVIEW_REQUIRED: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    LEXICAL_FRAGMENT: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };

  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let enProtectedPreserved = 0;
  let teProtectedPreserved = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;
  let repeatedTeluguVerbCount = 0;
  let shortPartialEnCount = 0;
  let shortPartialTeCount = 0;

  let totalTokens = 0;
  let resolvedTokens = 0;
  let clausesTotal = 0;
  let recordsWithActor = 0;
  let recordsWithAction = 0;
  let recordsWithObject = 0;

  const payloadsToPromote: Array<{ out: string; json: string }> = [];
  const enReviewSamples: Array<Record<string, unknown>> = [];
  const teReviewSamples: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p17 = (JSON.parse(fs.readFileSync(path.join(PHASE17_BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const p18Records: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p17[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({
        input,
        sargaContext,
      });
      sargaContext = nextContext;

      const supCount = bilingualRecord.supportingTokens?.length || 0;
      const uncCount = bilingualRecord.uncertainWords?.length || 0;
      totalTokens += supCount + uncCount;
      resolvedTokens += supCount;
      clausesTotal += bilingualRecord.clauseCoverageChecklist?.allMeaningfulClausesRepresented ? 2 : 1;
      if (bilingualRecord.clauseCoverageChecklist?.essentialSubjectsRepresented) recordsWithActor++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialActionsRepresented) recordsWithAction++;
      if (bilingualRecord.clauseCoverageChecklist?.importantObjectsRepresented) recordsWithObject++;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        const prevEnMeaningful = String(prev.englishOutputType) !== "INSUFFICIENT_EVIDENCE";
        const prevEnProtected =
          prev.englishStatus === "HIGH_CONFIDENCE" ||
          prev.englishCompleteTier === "COMPLETE_VERIFIED" ||
          prev.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE";

        if (prevEnProtected) {
          enProtectedPreserved++;
          finalRecord.englishMeaning = prev.englishMeaning;
          finalRecord.englishOutputType = prev.englishOutputType;
          finalRecord.englishStatus = prev.englishStatus;
          finalRecord.englishConfidence = prev.englishConfidence;
          finalRecord.englishCompleteTier = prev.englishCompleteTier;
        } else if (prevEnMeaningful && String(finalRecord.englishOutputType) === "INSUFFICIENT_EVIDENCE") {
          enRegressionsPrevented++;
          finalRecord.englishMeaning = prev.englishMeaning;
          finalRecord.englishOutputType = prev.englishOutputType;
          finalRecord.englishStatus = prev.englishStatus;
          finalRecord.englishConfidence = prev.englishConfidence;
          finalRecord.englishCompleteTier = prev.englishCompleteTier;
        }

        const prevTeMeaningful = String(prev.teluguOutputType) !== "INSUFFICIENT_EVIDENCE";
        const prevTeProtected =
          prev.teluguStatus === "HIGH_CONFIDENCE" ||
          prev.teluguCompleteTier === "COMPLETE_VERIFIED" ||
          prev.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE";

        if (prevTeProtected) {
          teProtectedPreserved++;
          finalRecord.teluguMeaning = prev.teluguMeaning;
          finalRecord.teluguOutputType = prev.teluguOutputType;
          finalRecord.teluguStatus = prev.teluguStatus;
          finalRecord.teluguConfidence = prev.teluguConfidence;
          finalRecord.teluguCompleteTier = prev.teluguCompleteTier;
        } else if (prevTeMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE") {
          teRegressionsPrevented++;
          finalRecord.teluguMeaning = prev.teluguMeaning;
          finalRecord.teluguOutputType = prev.teluguOutputType;
          finalRecord.teluguStatus = prev.teluguStatus;
          finalRecord.teluguConfidence = prev.teluguConfidence;
          finalRecord.teluguCompleteTier = prev.teluguCompleteTier;
        }
      }

      const enKey = String(finalRecord.englishCompleteTier || finalRecord.englishOutputType);
      const teKey = String(finalRecord.teluguCompleteTier || finalRecord.teluguOutputType);
      enCounts[enKey] = (enCounts[enKey] || 0) + 1;
      teCounts[teKey] = (teCounts[teKey] || 0) + 1;

      if (enKey === "PARTIAL" && finalRecord.englishMeaning.trim().split(/\s+/).filter(Boolean).length < 3) {
        shortPartialEnCount++;
      }
      if (teKey === "PARTIAL" && finalRecord.teluguMeaning.trim().split(/\s+/).filter(Boolean).length < 3) {
        shortPartialTeCount++;
      }

      const teWords = (finalRecord.teluguMeaning || "").split(/\s+/).filter(Boolean);
      for (let i = 1; i < teWords.length; i++) {
        if (teWords[i] === teWords[i - 1] && teWords[i].length > 3) {
          repeatedTeluguVerbCount++;
          break;
        }
      }

      if (hasProhibitedFiller(finalRecord.teluguMeaning) || hasProhibitedEnglishFiller(finalRecord.englishMeaning)) {
        boilerplateCount++;
      }
      if (
        (String(finalRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE" &&
          (TELUGU_RE.test(finalRecord.englishMeaning) || DEVANAGARI_RE.test(finalRecord.englishMeaning))) ||
        (String(finalRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE" &&
          (LATIN_RE.test(finalRecord.teluguMeaning) || DEVANAGARI_RE.test(finalRecord.teluguMeaning)))
      ) {
        languageMixCount++;
      }

      if (enReviewSamples.length < 550 && shlokas.indexOf(input) % 35 === 0 && enKey !== "INSUFFICIENT_EVIDENCE") {
        enReviewSamples.push({
          coordinate: input.coordinate,
          status: enKey,
          englishMeaning: finalRecord.englishMeaning,
        });
      }
      if (teReviewSamples.length < 550 && shlokas.indexOf(input) % 35 === 0 && teKey !== "INSUFFICIENT_EVIDENCE") {
        teReviewSamples.push({
          coordinate: input.coordinate,
          status: teKey,
          teluguMeaning: finalRecord.teluguMeaning,
        });
      }

      p18Records[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "phase18-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: p18Records,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE18_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "phase18-v1",
    generatedAt: new Date().toISOString(),
    elapsedMs,
    totalShlokas: 22681,
    unrecoverableCount: 0,
    englishCounts: enCounts,
    teluguCounts: teCounts,
    englishMeaningfulCount: enMeaningful,
    teluguMeaningfulCount: teMeaningful,
  };
  const manifestStr = JSON.stringify(manifest, null, 2);
  fs.writeFileSync(path.join(PHASE18_DIR, "manifest.json"), manifestStr);

  const gatesPassed = boilerplateCount === 0 && languageMixCount === 0;
  if (gatesPassed) {
    for (const item of payloadsToPromote) {
      fs.writeFileSync(path.join(LIVE_DIR, item.out), item.json);
    }
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), manifestStr);
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_morphology_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalTokens,
        resolvedTokens,
        tokenResolutionPercent: Number(((resolvedTokens / Math.max(1, totalTokens)) * 100).toFixed(2)),
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_syntax_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalShlokas: 22681,
        clausesTotal,
        recordsWithActor,
        recordsWithAction,
        recordsWithObject,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_clause_completeness.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        shortPartialEnCount,
        shortPartialTeCount,
        repeatedTeluguVerbCount,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_english_quality.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        sampleCount: enReviewSamples.length,
        meaningfulCount: enMeaningful,
        counts: enCounts,
        samples: enReviewSamples,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_telugu_quality.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        sampleCount: teReviewSamples.length,
        meaningfulCount: teMeaningful,
        counts: teCounts,
        samples: teReviewSamples,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_phase17_regression.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        enProtectedPreserved,
        teProtectedPreserved,
        enRegressionsPrevented,
        teRegressionsPrevented,
        repeatedTeluguVerbCount,
        shortPartialEnCount,
        shortPartialTeCount,
        promotedToLive: gatesPassed,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase18_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        totalShlokas: 22681,
        promotedToLive: gatesPassed,
        english: {
          meaningfulBefore: 20419,
          meaningfulAfter: enMeaningful,
          meaningfulCoverageCount: enMeaningful,
          meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)),
          counts: enCounts,
          regressionsPrevented: enRegressionsPrevented,
          automatedValidationFailures: boilerplateCount + languageMixCount,
        },
        telugu: {
          meaningfulBefore: 20604,
          meaningfulAfter: teMeaningful,
          meaningfulCoverageCount: teMeaningful,
          meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)),
          counts: teCounts,
          regressionsPrevented: teRegressionsPrevented,
          automatedValidationFailures: boilerplateCount + languageMixCount,
        },
        qualityGates: { boilerplateCount, languageMixCount, repeatedTeluguVerbCount, shortPartialEnCount, shortPartialTeCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%) | shortPartial=${shortPartialEnCount}`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%) | shortPartial=${shortPartialTeCount} | repeatedTeVerbs=${repeatedTeluguVerbCount}`);
}

main();
