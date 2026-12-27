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
const PHASE10_DIR = path.join(ROOT, "backups", "ultimate11-pre", "bilingual");
const PHASE11_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase11");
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
  console.log("=== ULTIMATE PHASE 11: FULL CORPUS PIPELINE ===");
  fs.mkdirSync(PHASE11_DIR, { recursive: true });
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

  let enPartialToComplete = 0;
  let tePartialToComplete = 0;
  let enNewlyRecovered = 0;
  let teNewlyRecovered = 0;
  let enRegressionsRejected = 0;
  let teRegressionsRejected = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;

  const perKanda: Record<string, Record<string, unknown>> = {};

  for (const spec of KANDA_CORPUS_SPECS) {
    const phase10Records = (JSON.parse(fs.readFileSync(path.join(PHASE10_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const phase11Records: Record<string, BilingualSemanticRecord> = {};

    const kEnTiers = emptyTierMap();
    const kTeTiers = emptyTierMap();
    const kEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = phase10Records[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        if (
          prev.englishStatus === "HIGH_CONFIDENCE" ||
          prev.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE" ||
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
          prev.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE" ||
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
      }

      const enTier = finalRecord.englishCompleteTier || "UNRECOVERABLE";
      const teTier = finalRecord.teluguCompleteTier || "UNRECOVERABLE";

      enTiers[enTier]++;
      teTiers[teTier]++;
      enTypes[finalRecord.englishOutputType]++;
      teTypes[finalRecord.teluguOutputType]++;
      kEnTiers[enTier]++;
      kTeTiers[teTier]++;
      kEnTypes[finalRecord.englishOutputType]++;
      kTeTypes[finalRecord.teluguOutputType]++;

      if (prev) {
        if (
          prev.englishOutputType === "PARTIAL" &&
          (enTier === "COMPLETE_VERIFIED" || enTier === "COMPLETE_HIGH_CONFIDENCE")
        ) {
          enPartialToComplete++;
        }
        if (
          prev.teluguOutputType === "PARTIAL" &&
          (teTier === "COMPLETE_VERIFIED" || teTier === "COMPLETE_HIGH_CONFIDENCE")
        ) {
          tePartialToComplete++;
        }
        if (prev.englishOutputType === "UNRECOVERABLE" && finalRecord.englishOutputType !== "UNRECOVERABLE") {
          enNewlyRecovered++;
        }
        if (prev.teluguOutputType === "UNRECOVERABLE" && finalRecord.teluguOutputType !== "UNRECOVERABLE") {
          teNewlyRecovered++;
        }
      }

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

      phase11Records[input.coordinate] = finalRecord;
    }

    const enCert = kEnTiers.COMPLETE_VERIFIED + kEnTiers.COMPLETE_HIGH_CONFIDENCE;
    const teCert = kTeTiers.COMPLETE_VERIFIED + kTeTiers.COMPLETE_HIGH_CONFIDENCE;
    perKanda[spec.name] = {
      totalShlokas: shlokas.length,
      english: {
        tiers: kEnTiers,
        types: kEnTypes,
        certifiedCompleteCount: enCert,
        certifiedCompletePercent: Number(((enCert / shlokas.length) * 100).toFixed(2)),
        meaningfulCount: shlokas.length - kEnTypes.UNRECOVERABLE,
      },
      telugu: {
        tiers: kTeTiers,
        types: kTeTypes,
        certifiedCompleteCount: teCert,
        certifiedCompletePercent: Number(((teCert / shlokas.length) * 100).toFixed(2)),
        meaningfulCount: shlokas.length - kTeTypes.UNRECOVERABLE,
      },
    };

    const payload = {
      schemaVersion: 1,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: phase11Records,
    };
    fs.writeFileSync(path.join(PHASE11_DIR, spec.out), JSON.stringify(payload, null, 2));
    if (boilerplateCount === 0 && languageMixCount === 0) {
      fs.writeFileSync(path.join(LIVE_DIR, spec.out), JSON.stringify(payload, null, 2));
    }
  }

  const elapsedMs = Date.now() - startMs;
  const enCertifiedComplete = enTiers.COMPLETE_VERIFIED + enTiers.COMPLETE_HIGH_CONFIDENCE;
  const teCertifiedComplete = teTiers.COMPLETE_VERIFIED + teTiers.COMPLETE_HIGH_CONFIDENCE;
  const enCertifiedPct = Number(((enCertifiedComplete / 22681) * 100).toFixed(2));
  const teCertifiedPct = Number(((teCertifiedComplete / 22681) * 100).toFixed(2));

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
  fs.writeFileSync(path.join(PHASE11_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (boilerplateCount === 0 && languageMixCount === 0) {
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate11_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        totalShlokas: 22681,
        english: {
          completeVerified: enTiers.COMPLETE_VERIFIED,
          completeHighConfidence: enTiers.COMPLETE_HIGH_CONFIDENCE,
          certifiedCompleteCount: enCertifiedComplete,
          certifiedCompletePercent: enCertifiedPct,
          crossed70Percent: enCertifiedComplete >= 15877,
          tiers: enTiers,
          outputTypes: enTypes,
          meaningfulCount: 22681 - enTypes.UNRECOVERABLE,
          newlyRecovered: enNewlyRecovered,
          partialToComplete: enPartialToComplete,
        },
        telugu: {
          completeVerified: teTiers.COMPLETE_VERIFIED,
          completeHighConfidence: teTiers.COMPLETE_HIGH_CONFIDENCE,
          certifiedCompleteCount: teCertifiedComplete,
          certifiedCompletePercent: teCertifiedPct,
          crossed70Percent: teCertifiedComplete >= 15877,
          tiers: teTiers,
          outputTypes: teTypes,
          meaningfulCount: 22681 - teTypes.UNRECOVERABLE,
          newlyRecovered: teNewlyRecovered,
          partialToComplete: tePartialToComplete,
        },
        perKanda,
        qualityGates: { boilerplateCount, languageMixCount, enRegressionsRejected, teRegressionsRejected },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms`);
  console.log(`EN Certified Complete: ${enCertifiedComplete}/22681 (${enCertifiedPct}%) | Meaningful: ${22681 - enTypes.UNRECOVERABLE}`);
  console.log(`TE Certified Complete: ${teCertifiedComplete}/22681 (${teCertifiedPct}%) | Meaningful: ${22681 - teTypes.UNRECOVERABLE}`);
  console.log(`Quality gates -> boilerplate:${boilerplateCount}, langMix:${languageMixCount}`);
}

main();
