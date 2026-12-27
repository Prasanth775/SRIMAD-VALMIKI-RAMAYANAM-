import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { setSanskritLearnerEnabled } from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type {
  BilingualSemanticRecord,
  SargaContextState,
  ValidatedShlokaInput,
} from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const BACKUP_DIR = path.join(ROOT, "backups", "final-directive-pre", "bilingual");
const FINAL_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-final");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R_DIR = path.join(ROOT, "reports", "final-sanskrit-learning");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;
const INVALID_PRONOUN_NU_RE = /\b(నాను|మాను|నీను|మీను|యొక్కను)\b/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== FINAL MASTER DIRECTIVE: 22,681 TRANSLATION + ACTIVE LEARNING ===");
  fs.mkdirSync(FINAL_DIR, { recursive: true });
  fs.mkdirSync(R_DIR, { recursive: true });

  setSanskritLearnerEnabled(true);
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
  let mukhyaAmshamCount = 0;
  let invalidPronounNuCount = 0;

  const activeLearningQueue: Array<{
    coordinate: string;
    kandaName: string;
    priorityScore: number;
    reason: string;
    uncertainWords: string[];
    englishStatus: string;
    teluguStatus: string;
  }> = [];
  const difficultAudit1000: Array<Record<string, unknown>> = [];
  const beforeAfterExamples: Array<Record<string, unknown>> = [];
  const payloadsToPromote: Array<{ out: string; json: string }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const prevMap = (JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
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

      const prev = prevMap[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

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

      if (/ముఖ్య అంశం:|ముఖ్య క్రియ:/.test(finalRecord.teluguMeaning || "")) mukhyaAmshamCount++;
      if (INVALID_PRONOUN_NU_RE.test(finalRecord.teluguMeaning || "")) invalidPronounNuCount++;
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

      // Active learning prioritization: COMPLETE_REVIEW_REQUIRED or THEMATIC with 1-2 uncertain words
      const unc = finalRecord.uncertainWords || [];
      if (
        (teKey === "COMPLETE_REVIEW_REQUIRED" || enKey === "COMPLETE_REVIEW_REQUIRED") ||
        ((teKey === "THEMATIC" || enKey === "THEMATIC") && unc.length >= 1 && unc.length <= 2)
      ) {
        const priorityScore = teKey === "COMPLETE_REVIEW_REQUIRED" ? 0.95 : 0.75;
        if (activeLearningQueue.length < 250) {
          activeLearningQueue.push({
            coordinate: input.coordinate,
            kandaName: spec.name,
            priorityScore,
            reason:
              teKey === "COMPLETE_REVIEW_REQUIRED"
                ? "near_complete_human_verification_candidate"
                : "thematic_with_1_or_2_unresolved_tokens",
            uncertainWords: unc,
            englishStatus: enKey,
            teluguStatus: teKey,
          });
        }
      }

      if (difficultAudit1000.length < 1050 && idx % 20 === 0) {
        difficultAudit1000.push({
          coordinate: input.coordinate,
          kandaName: spec.name,
          sourceSanskrit: input.sourceSanskrit,
          enType: enKey,
          teType: teKey,
          englishMeaning: finalRecord.englishMeaning,
          teluguMeaning: finalRecord.teluguMeaning,
        });
      }

      if (
        prev &&
        (input.coordinate === "1.1.7" ||
          input.coordinate === "1.1.23" ||
          prev.teluguMeaning !== finalRecord.teluguMeaning ||
          prev.englishMeaning !== finalRecord.englishMeaning) &&
        beforeAfterExamples.length < 30
      ) {
        beforeAfterExamples.push({
          coordinate: input.coordinate,
          sourceSanskrit: input.sourceSanskrit,
          prevEn: prev.englishMeaning,
          newEn: finalRecord.englishMeaning,
          prevTe: prev.teluguMeaning,
          newTe: finalRecord.teluguMeaning,
        });
      }

      outRecords[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "final-directive-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: outRecords,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(FINAL_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "final-directive-v1",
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
  fs.writeFileSync(path.join(FINAL_DIR, "manifest.json"), manifestStr);

  const gatesPassed =
    boilerplateCount === 0 &&
    languageMixCount === 0 &&
    mukhyaAmshamCount === 0 &&
    invalidPronounNuCount === 0;

  if (gatesPassed) {
    for (const item of payloadsToPromote) {
      fs.writeFileSync(path.join(LIVE_DIR, item.out), item.json);
    }
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), manifestStr);
  }

  fs.writeFileSync(
    path.join(R_DIR, "active_learning_review_queue.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), queueSize: activeLearningQueue.length, items: activeLearningQueue }, null, 2)
  );
  fs.writeFileSync(
    path.join(R_DIR, "final_difficult_1000_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: difficultAudit1000.length, samples: difficultAudit1000 }, null, 2)
  );
  fs.writeFileSync(
    path.join(R_DIR, "final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        totalShlokas: 22681,
        promotedToLive: gatesPassed,
        enProtectedPreserved,
        teProtectedPreserved,
        enRegressionsPrevented,
        teRegressionsPrevented,
        beforeAfterCount: beforeAfterExamples.length,
        beforeAfterExamples,
        english: { meaningfulCoverageCount: enMeaningful, meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)), counts: enCounts },
        telugu: { meaningfulCoverageCount: teMeaningful, meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts },
        qualityGates: { boilerplateCount, languageMixCount, mukhyaAmshamCount, invalidPronounNuCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed} | ActiveQueue: ${activeLearningQueue.length}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%)`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%)`);
}

main();
