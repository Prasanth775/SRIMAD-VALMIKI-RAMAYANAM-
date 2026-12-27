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
const PHASE11_DIR = path.join(ROOT, "backups", "ultimate12-pre", "bilingual");
const PHASE12_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase12");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const REPORTS_DIR = path.join(ROOT, "reports");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function emptyTierMap(): Record<CompleteMeaningTier, number> {
  return {
    COMPLETE_VERIFIED: 0,
    COMPLETE_HIGH_CONFIDENCE: 0,
    COMPLETE_REVIEW_REQUIRED: 0,
    PARTIAL: 0,
    THEMATIC: 0,
    UNRECOVERABLE: 0,
  };
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 12: REPROCESS WITH STRICT REGRESSION PROTECTION ===");
  fs.mkdirSync(PHASE12_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const enTiers = emptyTierMap();
  const teTiers = emptyTierMap();
  const enTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const teTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

  let enChanged = 0;
  let teChanged = 0;
  let enRegressionsRejected = 0;
  let teRegressionsRejected = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const p11 = (JSON.parse(fs.readFileSync(path.join(PHASE11_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const p12Records: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p11[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        if (
          prev.englishStatus === "HIGH_CONFIDENCE" ||
          (prev.englishOutputType !== "UNRECOVERABLE" && finalRecord.englishOutputType === "UNRECOVERABLE")
        ) {
          if (prev.englishOutputType !== "UNRECOVERABLE" && finalRecord.englishOutputType === "UNRECOVERABLE") {
            enRegressionsRejected++;
          }
          finalRecord.englishMeaning = prev.englishMeaning;
          finalRecord.englishOutputType = prev.englishOutputType;
          finalRecord.englishStatus = prev.englishStatus;
          finalRecord.englishConfidence = prev.englishConfidence;
          finalRecord.englishCompleteTier = prev.englishCompleteTier;
        }
        if (
          prev.teluguStatus === "HIGH_CONFIDENCE" ||
          (prev.teluguOutputType !== "UNRECOVERABLE" && finalRecord.teluguOutputType === "UNRECOVERABLE")
        ) {
          if (prev.teluguOutputType !== "UNRECOVERABLE" && finalRecord.teluguOutputType === "UNRECOVERABLE") {
            teRegressionsRejected++;
          }
          finalRecord.teluguMeaning = prev.teluguMeaning;
          finalRecord.teluguOutputType = prev.teluguOutputType;
          finalRecord.teluguStatus = prev.teluguStatus;
          finalRecord.teluguConfidence = prev.teluguConfidence;
          finalRecord.teluguCompleteTier = prev.teluguCompleteTier;
        }

        if (finalRecord.englishMeaning !== prev.englishMeaning) enChanged++;
        if (finalRecord.teluguMeaning !== prev.teluguMeaning) teChanged++;
      }

      enTiers[finalRecord.englishCompleteTier || "UNRECOVERABLE"]++;
      teTiers[finalRecord.teluguCompleteTier || "UNRECOVERABLE"]++;
      enTypes[finalRecord.englishOutputType]++;
      teTypes[finalRecord.teluguOutputType]++;

      if (hasProhibitedFiller(finalRecord.teluguMeaning) || hasProhibitedEnglishFiller(finalRecord.englishMeaning)) {
        boilerplateCount++;
      }
      if (
        (finalRecord.englishOutputType !== "UNRECOVERABLE" &&
          (TELUGU_RE.test(finalRecord.englishMeaning) || DEVANAGARI_RE.test(finalRecord.englishMeaning))) ||
        (finalRecord.teluguOutputType !== "UNRECOVERABLE" &&
          (LATIN_RE.test(finalRecord.teluguMeaning) || DEVANAGARI_RE.test(finalRecord.teluguMeaning)))
      ) {
        languageMixCount++;
      }

      p12Records[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 1,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: p12Records,
    };
    fs.writeFileSync(path.join(PHASE12_DIR, spec.out), JSON.stringify(payload, null, 2));
    if (boilerplateCount === 0 && languageMixCount === 0) {
      fs.writeFileSync(path.join(LIVE_DIR, spec.out), JSON.stringify(payload, null, 2));
    }
  }

  const elapsedMs = Date.now() - startMs;
  const enCertified = enTiers.COMPLETE_VERIFIED + enTiers.COMPLETE_HIGH_CONFIDENCE;
  const teCertified = teTiers.COMPLETE_VERIFIED + teTiers.COMPLETE_HIGH_CONFIDENCE;

  const manifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    elapsedMs,
    totalShlokas: 22681,
    englishOutputTypeSummary: enTypes,
    teluguOutputTypeSummary: teTypes,
    englishCompleteTiers: enTiers,
    teluguCompleteTiers: teTiers,
  };
  fs.writeFileSync(path.join(PHASE12_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (boilerplateCount === 0 && languageMixCount === 0) {
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase12_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        totalShlokas: 22681,
        english: {
          certifiedCompleteCount: enCertified,
          certifiedCompletePercent: Number(((enCertified / 22681) * 100).toFixed(2)),
          crossed70Percent: enCertified >= 15877,
          tiers: enTiers,
          outputTypes: enTypes,
          meaningfulCount: 22681 - enTypes.UNRECOVERABLE,
          changedFromPhase11: enChanged,
          regressionsRejected: enRegressionsRejected,
          automatedValidationFailures: boilerplateCount + languageMixCount,
        },
        telugu: {
          certifiedCompleteCount: teCertified,
          certifiedCompletePercent: Number(((teCertified / 22681) * 100).toFixed(2)),
          crossed70Percent: teCertified >= 15877,
          tiers: teTiers,
          outputTypes: teTypes,
          meaningfulCount: 22681 - teTypes.UNRECOVERABLE,
          changedFromPhase11: teChanged,
          regressionsRejected: teRegressionsRejected,
          automatedValidationFailures: boilerplateCount + languageMixCount,
        },
        qualityGates: { boilerplateCount, languageMixCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | EN changed: ${enChanged}, TE changed: ${teChanged}`);
  console.log(`EN Certified: ${enCertified}/22681 | Meaningful: ${22681 - enTypes.UNRECOVERABLE}`);
  console.log(`TE Certified: ${teCertified}/22681 | Meaningful: ${22681 - teTypes.UNRECOVERABLE}`);
}

main();
