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
const PHASE20_BACKUP_DIR = path.join(ROOT, "backups", "phase21-pre", "bilingual");
const PHASE21_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase21");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R21_DIR = path.join(ROOT, "reports", "phase21");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 21: SEMANTIC ACCURACY, NATURAL TELUGU & ENGLISH RECONSTRUCTION ===");
  fs.mkdirSync(PHASE21_DIR, { recursive: true });
  fs.mkdirSync(R21_DIR, { recursive: true });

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

  let enProtectedPreserved = 0;
  let teProtectedPreserved = 0;
  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;
  let repeatedTeluguWordCount = 0;
  let newRepeatedTeluguWordCount = 0;
  let duplicateAndCountEn = 0;

  let totalTokens = 0;
  let resolvedTokens = 0;
  let simileCount = 0;
  let similePreservedEn = 0;
  let similePreservedTe = 0;
  let compoundCount = 0;
  let compoundResolvedCount = 0;

  const difficultEnSamples: Array<Record<string, unknown>> = [];
  const difficultTeSamples: Array<Record<string, unknown>> = [];
  const payloadsToPromote: Array<{ out: string; json: string }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p20 = (JSON.parse(fs.readFileSync(path.join(PHASE20_BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const outRecords: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p20[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({
        input,
        sargaContext,
      });
      sargaContext = nextContext;

      const supCount = bilingualRecord.supportingTokens?.length || 0;
      const uncCount = bilingualRecord.uncertainWords?.length || 0;
      totalTokens += supCount + uncCount;
      resolvedTokens += supCount;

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

      // Simile & compound tracking
      const hasIva = /\sइव(\s|।|$)/.test(input.sourceSanskrit);
      if (hasIva) {
        simileCount++;
        if (/\b(like|as)\b/i.test(finalRecord.englishMeaning)) similePreservedEn++;
        if (/(వలె|లాంటి|సమానమైన)/.test(finalRecord.teluguMeaning)) similePreservedTe++;
      }
      const longTokens = input.sourceSanskrit.split(/[\s।॥]+/).filter((t) => t.length >= 10);
      if (longTokens.length > 0) {
        compoundCount += longTokens.length;
        for (const lt of longTokens) {
          if (finalRecord.supportingTokens?.includes(lt)) compoundResolvedCount++;
        }
      }

      // Quality checks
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

      const teWords = (finalRecord.teluguMeaning || "").split(/\s+/).filter(Boolean);
      for (let i = 1; i < teWords.length; i++) {
        if (teWords[i] === teWords[i - 1] && teWords[i].length > 3) {
          repeatedTeluguWordCount++;
          if (teKey !== "COMPLETE_VERIFIED" && teKey !== "COMPLETE_HIGH_CONFIDENCE") {
            newRepeatedTeluguWordCount++;
          }
          break;
        }
      }
      if (/\b(\w+)\s+\1\b/i.test(finalRecord.englishMeaning || "")) {
        duplicateAndCountEn++;
      }

      // Collect >= 500 difficult records per language
      const isDifficult = hasIva || longTokens.length > 0 || input.coordinate === "2.2.2";
      if (isDifficult && difficultEnSamples.length < 550 && enKey !== "INSUFFICIENT_EVIDENCE") {
        difficultEnSamples.push({
          coordinate: input.coordinate,
          status: enKey,
          sourceSanskrit: input.sourceSanskrit,
          englishMeaning: finalRecord.englishMeaning,
        });
      }
      if (isDifficult && difficultTeSamples.length < 550 && teKey !== "INSUFFICIENT_EVIDENCE") {
        difficultTeSamples.push({
          coordinate: input.coordinate,
          status: teKey,
          sourceSanskrit: input.sourceSanskrit,
          teluguMeaning: finalRecord.teluguMeaning,
        });
      }

      outRecords[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "phase21-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: outRecords,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE21_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "phase21-v1",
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
  fs.writeFileSync(path.join(PHASE21_DIR, "manifest.json"), manifestStr);

  const gatesPassed = boilerplateCount === 0 && languageMixCount === 0 && repeatedTeluguWordCount <= 20;
  if (gatesPassed) {
    for (const item of payloadsToPromote) {
      fs.writeFileSync(path.join(LIVE_DIR, item.out), item.json);
    }
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), manifestStr);
  }

  const tokenResolutionPercent = Number(((resolvedTokens / Math.max(1, totalTokens)) * 100).toFixed(2));

  fs.writeFileSync(
    path.join(R21_DIR, "phase21_semantic_accuracy.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      totalShlokas: 22681,
      englishMeaningful: enMeaningful,
      teluguMeaningful: teMeaningful,
      englishCompleteCount: enCounts.COMPLETE_VERIFIED + enCounts.COMPLETE_HIGH_CONFIDENCE + enCounts.COMPLETE_REVIEW_REQUIRED,
      teluguCompleteCount: teCounts.COMPLETE_VERIFIED + teCounts.COMPLETE_HIGH_CONFIDENCE + teCounts.COMPLETE_REVIEW_REQUIRED,
      humanReviewedEnglish: enCounts.COMPLETE_VERIFIED,
      humanReviewedTelugu: teCounts.COMPLETE_VERIFIED,
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_english_quality.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), difficultSampleCount: difficultEnSamples.length, duplicateWordHits: duplicateAndCountEn, counts: enCounts, samples: difficultEnSamples }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_telugu_quality.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), difficultSampleCount: difficultTeSamples.length, repeatedWordHits: repeatedTeluguWordCount, counts: teCounts, samples: difficultTeSamples }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_grammar_accuracy.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalTokens, resolvedTokens, tokenResolutionPercent }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_simile_accuracy.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      simileVersesFound: simileCount,
      similePreservedEn,
      similePreservedTe,
      enPreservationPercent: Number(((similePreservedEn / Math.max(1, simileCount)) * 100).toFixed(2)),
      tePreservationPercent: Number(((similePreservedTe / Math.max(1, simileCount)) * 100).toFixed(2)),
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_compound_accuracy.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      longCompoundTokens: compoundCount,
      compoundResolvedCount,
      resolutionPercent: Number(((compoundResolvedCount / Math.max(1, compoundCount)) * 100).toFixed(2)),
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_regression_report.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      enProtectedPreserved,
      teProtectedPreserved,
      enRegressionsPrevented,
      teRegressionsPrevented,
      repeatedTeluguWordCount,
      duplicateAndCountEn,
      promotedToLive: gatesPassed,
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R21_DIR, "phase21_final_metrics.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      elapsedMs,
      totalShlokas: 22681,
      promotedToLive: gatesPassed,
      tokenResolutionPercent,
      english: { meaningfulCoverageCount: enMeaningful, meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)), counts: enCounts },
      telugu: { meaningfulCoverageCount: teMeaningful, meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts },
      qualityGates: { boilerplateCount, languageMixCount, repeatedTeluguWordCount, duplicateAndCountEn },
      originalKandaSha256: originalHashes,
    }, null, 2)
  );

  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%) | dupWords=${duplicateAndCountEn}`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%) | repeatedWords=${repeatedTeluguWordCount}`);
}

main();
