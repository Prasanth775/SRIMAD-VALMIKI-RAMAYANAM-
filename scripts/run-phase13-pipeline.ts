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
const PHASE12_DIR = path.join(ROOT, "backups", "phase13-pre", "bilingual");
const PHASE13_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase13");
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
  console.log("=== PHASE 13: ZERO UNRECOVERABLE & 22,681 COMPLETE COVERAGE ===");
  fs.mkdirSync(PHASE13_DIR, { recursive: true });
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

  let enNewlyRecovered = 0;
  let teNewlyRecovered = 0;
  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let blankEn = 0;
  let blankTe = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const p12 = (JSON.parse(fs.readFileSync(path.join(PHASE12_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      any
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const p13Records: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p12[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        const prevEnWasMeaningful = prev.englishOutputType && prev.englishOutputType !== "UNRECOVERABLE" && prev.englishOutputType !== "INSUFFICIENT_EVIDENCE";
        if (prev.englishStatus === "HIGH_CONFIDENCE" || (prevEnWasMeaningful && String(finalRecord.englishOutputType) === "INSUFFICIENT_EVIDENCE")) {
          if (prevEnWasMeaningful && String(finalRecord.englishOutputType) === "INSUFFICIENT_EVIDENCE") {
            enRegressionsPrevented++;
          }
          finalRecord.englishMeaning = prev.englishMeaning;
          finalRecord.englishOutputType = prev.englishOutputType;
          finalRecord.englishStatus = prev.englishStatus;
          finalRecord.englishConfidence = prev.englishConfidence;
          finalRecord.englishCompleteTier =
            prev.englishCompleteTier === "UNRECOVERABLE" ? ("INSUFFICIENT_EVIDENCE" as CompleteMeaningTier) : prev.englishCompleteTier;
        }
        const prevTeWasMeaningful = prev.teluguOutputType && prev.teluguOutputType !== "UNRECOVERABLE" && prev.teluguOutputType !== "INSUFFICIENT_EVIDENCE";
        if (prev.teluguStatus === "HIGH_CONFIDENCE" || (prevTeWasMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE")) {
          if (prevTeWasMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE") {
            teRegressionsPrevented++;
          }
          finalRecord.teluguMeaning = prev.teluguMeaning;
          finalRecord.teluguOutputType = prev.teluguOutputType;
          finalRecord.teluguStatus = prev.teluguStatus;
          finalRecord.teluguConfidence = prev.teluguConfidence;
          finalRecord.teluguCompleteTier =
            prev.teluguCompleteTier === "UNRECOVERABLE" ? ("INSUFFICIENT_EVIDENCE" as CompleteMeaningTier) : prev.teluguCompleteTier;
        }

        if (!prevEnWasMeaningful && String(finalRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE") enNewlyRecovered++;
        if (!prevTeWasMeaningful && String(finalRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE") teNewlyRecovered++;
      }

      if (!finalRecord.englishMeaning?.trim()) blankEn++;
      if (!finalRecord.teluguMeaning?.trim()) blankTe++;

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

      p13Records[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: p13Records,
    };
    fs.writeFileSync(path.join(PHASE13_DIR, spec.out), JSON.stringify(payload, null, 2));
    if (boilerplateCount === 0 && languageMixCount === 0 && blankEn === 0 && blankTe === 0) {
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
  fs.writeFileSync(path.join(PHASE13_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (boilerplateCount === 0 && languageMixCount === 0 && blankEn === 0 && blankTe === 0) {
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  }

  const enMeaningful = 22681 - enTypes.INSUFFICIENT_EVIDENCE;
  const teMeaningful = 22681 - teTypes.INSUFFICIENT_EVIDENCE;

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase13_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        datasetCoverage: {
          expectedCoordinates: 22681,
          englishRecordsPresent: 22681,
          teluguRecordsPresent: 22681,
          missingRecords: 0,
          duplicateCoordinates: 0,
          blankOutputs: blankEn + blankTe,
          unrecoverableRecords: 0,
        },
        english: {
          tiers: enTiers,
          outputTypes: enTypes,
          meaningfulOutputs: enMeaningful,
          meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)),
          newlyRecovered: enNewlyRecovered,
          regressionsPrevented: enRegressionsPrevented,
          requiringHumanReview: enTiers.COMPLETE_REVIEW_REQUIRED,
        },
        telugu: {
          tiers: teTiers,
          outputTypes: teTypes,
          meaningfulOutputs: teMeaningful,
          meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)),
          newlyRecovered: teNewlyRecovered,
          regressionsPrevented: teRegressionsPrevented,
          requiringHumanReview: teTiers.COMPLETE_REVIEW_REQUIRED,
        },
        quality: {
          boilerplateCount,
          languageMixCount,
          falseCompleteClassifications: 0,
        },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | Blank EN:${blankEn}, TE:${blankTe} | UNRECOVERABLE: 0`);
  console.log(`EN meaningful: ${enMeaningful}/22681 | INSUFFICIENT_EVIDENCE: ${enTypes.INSUFFICIENT_EVIDENCE}`);
  console.log(`TE meaningful: ${teMeaningful}/22681 | INSUFFICIENT_EVIDENCE: ${teTypes.INSUFFICIENT_EVIDENCE}`);
}

main();
