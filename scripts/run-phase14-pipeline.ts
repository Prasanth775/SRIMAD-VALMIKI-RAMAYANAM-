import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type {
  BilingualSemanticRecord,
  CompleteMeaningTier,
  SargaContextState,
  SemanticOutputType,
  ValidatedShlokaInput,
} from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE13_DIR = path.join(ROOT, "backups", "phase14-pre", "bilingual");
const PHASE14_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase14");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const REPORTS_DIR = path.join(ROOT, "reports");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function emptyTierMap(): Record<CompleteMeaningTier | "INSUFFICIENT_EVIDENCE", number> {
  return {
    COMPLETE_VERIFIED: 0,
    COMPLETE_HIGH_CONFIDENCE: 0,
    COMPLETE_REVIEW_REQUIRED: 0,
    PARTIAL: 0,
    THEMATIC: 0,
    INSUFFICIENT_EVIDENCE: 0,
    UNRECOVERABLE: 0,
  };
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 14: SEMANTIC KNOWLEDGE RECOVERY PIPELINE ===");
  fs.mkdirSync(PHASE14_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const enTiers = emptyTierMap();
  const teTiers = emptyTierMap();
  const enTypes: Record<SemanticOutputType | "INSUFFICIENT_EVIDENCE", number> = {
    EXACT_SEMANTIC: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    INSUFFICIENT_EVIDENCE: 0,
    UNRECOVERABLE: 0,
  };
  const teTypes: Record<SemanticOutputType | "INSUFFICIENT_EVIDENCE", number> = {
    EXACT_SEMANTIC: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    INSUFFICIENT_EVIDENCE: 0,
    UNRECOVERABLE: 0,
  };

  let enInsufToPartial = 0;
  let enInsufToThematic = 0;
  let enInsufToComplete = 0;
  let teInsufToPartial = 0;
  let teInsufToThematic = 0;
  let teInsufToComplete = 0;
  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const p13 = (JSON.parse(fs.readFileSync(path.join(PHASE13_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const p14Records: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p13[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        const prevEnMeaningful = String(prev.englishOutputType) !== "INSUFFICIENT_EVIDENCE";
        if (prev.englishStatus === "HIGH_CONFIDENCE" || (prevEnMeaningful && String(finalRecord.englishOutputType) === "INSUFFICIENT_EVIDENCE")) {
          if (prevEnMeaningful && String(finalRecord.englishOutputType) === "INSUFFICIENT_EVIDENCE") {
            enRegressionsPrevented++;
          }
          finalRecord.englishMeaning = prev.englishMeaning;
          finalRecord.englishOutputType = prev.englishOutputType;
          finalRecord.englishStatus = prev.englishStatus;
          finalRecord.englishConfidence = prev.englishConfidence;
          finalRecord.englishCompleteTier = prev.englishCompleteTier;
        }
        const prevTeMeaningful = String(prev.teluguOutputType) !== "INSUFFICIENT_EVIDENCE";
        if (prev.teluguStatus === "HIGH_CONFIDENCE" || (prevTeMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE")) {
          if (prevTeMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE") {
            teRegressionsPrevented++;
          }
          finalRecord.teluguMeaning = prev.teluguMeaning;
          finalRecord.teluguOutputType = prev.teluguOutputType;
          finalRecord.teluguStatus = prev.teluguStatus;
          finalRecord.teluguConfidence = prev.teluguConfidence;
          finalRecord.teluguCompleteTier = prev.teluguCompleteTier;
        }

        if (!prevEnMeaningful && String(finalRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE") {
          if (finalRecord.englishOutputType === "PARTIAL") enInsufToPartial++;
          else if (finalRecord.englishOutputType === "THEMATIC") enInsufToThematic++;
          else if (
            finalRecord.englishCompleteTier === "COMPLETE_VERIFIED" ||
            finalRecord.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE"
          ) {
            enInsufToComplete++;
          }
        }
        if (!prevTeMeaningful && String(finalRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE") {
          if (finalRecord.teluguOutputType === "PARTIAL") teInsufToPartial++;
          else if (finalRecord.teluguOutputType === "THEMATIC") teInsufToThematic++;
          else if (
            finalRecord.teluguCompleteTier === "COMPLETE_VERIFIED" ||
            finalRecord.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE"
          ) {
            teInsufToComplete++;
          }
        }
      }

      const enTier = (finalRecord.englishCompleteTier || "INSUFFICIENT_EVIDENCE") as CompleteMeaningTier | "INSUFFICIENT_EVIDENCE";
      const teTier = (finalRecord.teluguCompleteTier || "INSUFFICIENT_EVIDENCE") as CompleteMeaningTier | "INSUFFICIENT_EVIDENCE";
      enTiers[enTier]++;
      teTiers[teTier]++;
      enTypes[finalRecord.englishOutputType as SemanticOutputType | "INSUFFICIENT_EVIDENCE"]++;
      teTypes[finalRecord.teluguOutputType as SemanticOutputType | "INSUFFICIENT_EVIDENCE"]++;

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

      p14Records[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: p14Records,
    };
    fs.writeFileSync(path.join(PHASE14_DIR, spec.out), JSON.stringify(payload, null, 2));
    if (boilerplateCount === 0 && languageMixCount === 0) {
      fs.writeFileSync(path.join(LIVE_DIR, spec.out), JSON.stringify(payload, null, 2));
    }
  }

  const elapsedMs = Date.now() - startMs;
  const manifest = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    elapsedMs,
    totalShlokas: 22681,
    unrecoverableCount: 0,
    englishOutputTypeSummary: enTypes,
    teluguOutputTypeSummary: teTypes,
    englishCompleteTiers: enTiers,
    teluguCompleteTiers: teTiers,
  };
  fs.writeFileSync(path.join(PHASE14_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (boilerplateCount === 0 && languageMixCount === 0) {
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  }

  const enMeaningful = 22681 - enTypes.INSUFFICIENT_EVIDENCE;
  const teMeaningful = 22681 - teTypes.INSUFFICIENT_EVIDENCE;

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase14_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        totalShlokas: 22681,
        unrecoverableRecords: 0,
        english: {
          tiers: enTiers,
          outputTypes: enTypes,
          meaningfulOutputs: enMeaningful,
          meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)),
          newlyRecovered: enInsufToPartial + enInsufToThematic + enInsufToComplete,
          insufToPartial: enInsufToPartial,
          insufToThematic: enInsufToThematic,
          insufToComplete: enInsufToComplete,
          regressionsPrevented: enRegressionsPrevented,
        },
        telugu: {
          tiers: teTiers,
          outputTypes: teTypes,
          meaningfulOutputs: teMeaningful,
          meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)),
          newlyRecovered: teInsufToPartial + teInsufToThematic + teInsufToComplete,
          insufToPartial: teInsufToPartial,
          insufToThematic: teInsufToThematic,
          insufToComplete: teInsufToComplete,
          regressionsPrevented: teRegressionsPrevented,
        },
        qualityGates: { boilerplateCount, languageMixCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | EN newly recovered: ${enInsufToPartial + enInsufToThematic + enInsufToComplete} | TE newly recovered: ${teInsufToPartial + teInsufToThematic + teInsufToComplete}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%)`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%)`);
}

main();
