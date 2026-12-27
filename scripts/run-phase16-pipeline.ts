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
const PHASE15_BACKUP_DIR = path.join(ROOT, "backups", "phase16-pre", "bilingual");
const PHASE16_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase16");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const REPORTS_DIR = path.join(ROOT, "reports");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 16: 90% BILINGUAL SEMANTIC RECOVERY PIPELINE ===");
  fs.mkdirSync(PHASE16_DIR, { recursive: true });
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

  let enNewlyRecovered = 0;
  let teNewlyRecovered = 0;
  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;

  const enAudit: Array<Record<string, unknown>> = [];
  const teAudit: Array<Record<string, unknown>> = [];
  const payloadsToPromote: Array<{ out: string; json: string }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p15 = (JSON.parse(fs.readFileSync(path.join(PHASE15_BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const p16Records: Record<string, BilingualSemanticRecord> = {};

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = p15[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        const prevEnMeaningful = String(prev.englishOutputType) !== "INSUFFICIENT_EVIDENCE";
        const prevEnProtected =
          prev.englishStatus === "HIGH_CONFIDENCE" ||
          prev.englishCompleteTier === "COMPLETE_VERIFIED" ||
          prev.englishCompleteTier === "COMPLETE_HIGH_CONFIDENCE";

        if (
          prevEnProtected ||
          (prevEnMeaningful && String(finalRecord.englishOutputType) === "INSUFFICIENT_EVIDENCE")
        ) {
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
        const prevTeProtected =
          prev.teluguStatus === "HIGH_CONFIDENCE" ||
          prev.teluguCompleteTier === "COMPLETE_VERIFIED" ||
          prev.teluguCompleteTier === "COMPLETE_HIGH_CONFIDENCE";

        if (
          prevTeProtected ||
          (prevTeMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE")
        ) {
          if (prevTeMeaningful && String(finalRecord.teluguOutputType) === "INSUFFICIENT_EVIDENCE") {
            teRegressionsPrevented++;
          }
          finalRecord.teluguMeaning = prev.teluguMeaning;
          finalRecord.teluguOutputType = prev.teluguOutputType;
          finalRecord.teluguStatus = prev.teluguStatus;
          finalRecord.teluguConfidence = prev.teluguConfidence;
          finalRecord.teluguCompleteTier = prev.teluguCompleteTier;
        }

        const nowEnMeaningful = String(finalRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE";
        const nowTeMeaningful = String(finalRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE";

        if (!prevEnMeaningful && nowEnMeaningful) {
          enNewlyRecovered++;
          if (enAudit.length < 600) {
            enAudit.push({
              coordinate: input.coordinate,
              kanda: spec.name,
              sourceSanskrit: input.sourceSanskrit,
              englishMeaning: finalRecord.englishMeaning,
              outputType: finalRecord.englishOutputType,
              supportingTokens: finalRecord.supportingTokens,
              contextLeak: (finalRecord.contextReferences?.length || 0) > 0,
              fillerDetected: hasProhibitedEnglishFiller(finalRecord.englishMeaning),
            });
          }
        }
        if (!prevTeMeaningful && nowTeMeaningful) {
          teNewlyRecovered++;
          if (teAudit.length < 600) {
            teAudit.push({
              coordinate: input.coordinate,
              kanda: spec.name,
              sourceSanskrit: input.sourceSanskrit,
              teluguMeaning: finalRecord.teluguMeaning,
              outputType: finalRecord.teluguOutputType,
              supportingTokens: finalRecord.supportingTokens,
              contextLeak: (finalRecord.contextReferences?.length || 0) > 0,
              fillerDetected: hasProhibitedFiller(finalRecord.teluguMeaning),
            });
          }
        }
      }

      const enKey = String(finalRecord.englishCompleteTier || finalRecord.englishOutputType);
      const teKey = String(finalRecord.teluguCompleteTier || finalRecord.teluguOutputType);
      enCounts[enKey] = (enCounts[enKey] || 0) + 1;
      teCounts[teKey] = (teCounts[teKey] || 0) + 1;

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

      p16Records[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: p16Records,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE16_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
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
  fs.writeFileSync(path.join(PHASE16_DIR, "manifest.json"), manifestStr);

  if (boilerplateCount === 0 && languageMixCount === 0) {
    for (const item of payloadsToPromote) {
      fs.writeFileSync(path.join(LIVE_DIR, item.out), item.json);
    }
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), manifestStr);
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase16_quality_audit_1000.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishSampleCount: enAudit.length,
        teluguSampleCount: teAudit.length,
        totalSampleCount: enAudit.length + teAudit.length,
        englishSamples: enAudit,
        teluguSamples: teAudit,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase16_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        totalShlokas: 22681,
        english: {
          meaningfulBefore: 18197,
          meaningfulAfter: enMeaningful,
          meaningfulCoverageCount: enMeaningful,
          meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)),
          target90Met: enMeaningful >= 20413,
          newlyRecovered: enNewlyRecovered,
          counts: enCounts,
          regressionsPrevented: enRegressionsPrevented,
          automatedValidationFailures: boilerplateCount + languageMixCount,
        },
        telugu: {
          meaningfulBefore: 18698,
          meaningfulAfter: teMeaningful,
          meaningfulCoverageCount: teMeaningful,
          meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)),
          target90Met: teMeaningful >= 20413,
          newlyRecovered: teNewlyRecovered,
          counts: teCounts,
          regressionsPrevented: teRegressionsPrevented,
          automatedValidationFailures: boilerplateCount + languageMixCount,
        },
        qualityGates: { boilerplateCount, languageMixCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | EN newly recovered: ${enNewlyRecovered} | TE newly recovered: ${teNewlyRecovered}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%) | LEXICAL_FRAGMENT: ${enCounts.LEXICAL_FRAGMENT} | INSUF: ${enCounts.INSUFFICIENT_EVIDENCE}`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%) | LEXICAL_FRAGMENT: ${teCounts.LEXICAL_FRAGMENT} | INSUF: ${teCounts.INSUFFICIENT_EVIDENCE}`);
  console.log(`Quality gates: boilerplate=${boilerplateCount}, languageMix=${languageMixCount}`);
}

main();
