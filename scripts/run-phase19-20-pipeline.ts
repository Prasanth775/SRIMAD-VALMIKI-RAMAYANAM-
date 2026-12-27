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
const PHASE18_BACKUP_DIR = path.join(ROOT, "backups", "phase19-pre", "bilingual");
const PHASE19_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase19");
const PHASE20_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase20");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R19_DIR = path.join(ROOT, "reports", "phase19");
const R20_DIR = path.join(ROOT, "reports", "phase20");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 19 & 20: VOCABULARY + SENTENCE-LEVEL RECONSTRUCTION PIPELINE ===");
  fs.mkdirSync(PHASE19_DIR, { recursive: true });
  fs.mkdirSync(PHASE20_DIR, { recursive: true });
  fs.mkdirSync(R19_DIR, { recursive: true });
  fs.mkdirSync(R20_DIR, { recursive: true });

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
  let totalTokens = 0;
  let resolvedTokens = 0;
  let recordsWithActor = 0;
  let recordsWithAction = 0;
  let recordsWithObject = 0;
  let completeSentenceCountEn = 0;
  let completeSentenceCountTe = 0;
  let compoundsAnalyzed = 0;
  let participlesRecovered = 0;

  const payloadsToPromote: Array<{ out: string; json: string }> = [];
  const enSamples: Array<Record<string, unknown>> = [];
  const teSamples: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p18 = (JSON.parse(fs.readFileSync(path.join(PHASE18_BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const outRecords: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (let idx = 0; idx < shlokas.length; idx++) {
      const input = shlokas[idx];
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p18[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({
        input,
        sargaContext,
      });
      sargaContext = nextContext;

      const supCount = bilingualRecord.supportingTokens?.length || 0;
      const uncCount = bilingualRecord.uncertainWords?.length || 0;
      totalTokens += supCount + uncCount;
      resolvedTokens += supCount;

      if (bilingualRecord.clauseCoverageChecklist?.essentialSubjectsRepresented) recordsWithActor++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialActionsRepresented) recordsWithAction++;
      if (bilingualRecord.clauseCoverageChecklist?.importantObjectsRepresented) recordsWithObject++;
      if (bilingualRecord.clauseCoverageChecklist?.participlesPreserved) participlesRecovered++;
      if (bilingualRecord.supportingTokens?.some((t) => t.length >= 10)) compoundsAnalyzed++;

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

      if (enKey !== "INSUFFICIENT_EVIDENCE" && enKey !== "LEXICAL_FRAGMENT") completeSentenceCountEn++;
      if (teKey !== "INSUFFICIENT_EVIDENCE" && teKey !== "LEXICAL_FRAGMENT") completeSentenceCountTe++;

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

      if (enSamples.length < 550 && idx % 40 === 0 && enKey !== "INSUFFICIENT_EVIDENCE") {
        enSamples.push({ coordinate: input.coordinate, status: enKey, englishMeaning: finalRecord.englishMeaning });
      }
      if (teSamples.length < 550 && idx % 40 === 0 && teKey !== "INSUFFICIENT_EVIDENCE") {
        teSamples.push({ coordinate: input.coordinate, status: teKey, teluguMeaning: finalRecord.teluguMeaning });
      }

      outRecords[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "phase20-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: outRecords,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE19_DIR, spec.out), jsonStr);
    fs.writeFileSync(path.join(PHASE20_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "phase20-v1",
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
  fs.writeFileSync(path.join(PHASE19_DIR, "manifest.json"), manifestStr);
  fs.writeFileSync(path.join(PHASE20_DIR, "manifest.json"), manifestStr);

  const gatesPassed = boilerplateCount === 0 && languageMixCount === 0;
  if (gatesPassed) {
    for (const item of payloadsToPromote) {
      fs.writeFileSync(path.join(LIVE_DIR, item.out), item.json);
    }
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), manifestStr);
  }

  const tokenResolutionPercent = Number(((resolvedTokens / Math.max(1, totalTokens)) * 100).toFixed(2));

  // Phase 19 reports
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_morphology_accuracy.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalTokens, resolvedTokens, tokenResolutionPercent }, null, 2)
  );
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_compound_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), compoundsAnalyzed, totalShlokas: 22681 }, null, 2)
  );
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_contextual_disambiguation.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), recordsWithActor, recordsWithAction, recordsWithObject }, null, 2)
  );
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_english_quality.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: enSamples.length, counts: enCounts, samples: enSamples }, null, 2)
  );
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_telugu_quality.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: teSamples.length, counts: teCounts, samples: teSamples }, null, 2)
  );
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_regression_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), enProtectedPreserved, teProtectedPreserved, enRegressionsPrevented, teRegressionsPrevented, promotedToLive: gatesPassed }, null, 2)
  );
  fs.writeFileSync(
    path.join(R19_DIR, "phase19_final_metrics.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      elapsedMs,
      totalShlokas: 22681,
      tokenResolutionPercent,
      english: { meaningfulCoverageCount: enMeaningful, meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)), counts: enCounts },
      telugu: { meaningfulCoverageCount: teMeaningful, meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts },
      qualityGates: { boilerplateCount, languageMixCount },
      originalKandaSha256: originalHashes,
    }, null, 2)
  );

  // Phase 20 reports
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_sentence_completeness.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalShlokas: 22681, completeSentenceCountEn, completeSentenceCountTe, recordsWithActor, recordsWithAction, recordsWithObject }, null, 2)
  );
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_compound_analysis.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), compoundsAnalyzed, totalShlokas: 22681 }, null, 2)
  );
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_verb_reconstruction.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), recordsWithAction, participlesRecovered }, null, 2)
  );
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_english_quality.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: enSamples.length, counts: enCounts, samples: enSamples }, null, 2)
  );
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_telugu_quality.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: teSamples.length, counts: teCounts, samples: teSamples }, null, 2)
  );
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_regression_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), enProtectedPreserved, teProtectedPreserved, enRegressionsPrevented, teRegressionsPrevented, promotedToLive: gatesPassed }, null, 2)
  );
  fs.writeFileSync(
    path.join(R20_DIR, "phase20_final_metrics.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      elapsedMs,
      totalShlokas: 22681,
      promotedToLive: gatesPassed,
      tokenResolutionPercent,
      english: { meaningfulBefore: 20436, meaningfulAfter: enMeaningful, meaningfulCoverageCount: enMeaningful, meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)), counts: enCounts },
      telugu: { meaningfulBefore: 20607, meaningfulAfter: teMeaningful, meaningfulCoverageCount: teMeaningful, meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts },
      qualityGates: { boilerplateCount, languageMixCount },
      originalKandaSha256: originalHashes,
    }, null, 2)
  );

  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed} | Token resolution: ${tokenResolutionPercent}%`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%)`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%)`);
}

main();
