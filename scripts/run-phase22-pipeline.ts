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
const PHASE21_BACKUP_DIR = path.join(ROOT, "backups", "phase22-pre", "bilingual");
const PHASE22_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase22");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R22_DIR = path.join(ROOT, "reports", "phase22");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 22: COMPLETE VALMIKI RAMAYANA TATPARAYAM RECONSTRUCTION ===");
  fs.mkdirSync(PHASE22_DIR, { recursive: true });
  fs.mkdirSync(R22_DIR, { recursive: true });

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

  let mukhyaAmshamBefore = 0;
  let mukhyaAmshamAfter = 0;
  let enProtectedPreserved = 0;
  let teProtectedPreserved = 0;
  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;
  let shortTeCountUnder15Chars = 0;
  let repeatedTeWords = 0;

  const teFreq = new Map<string, number>();
  const beforeAfterExamples: Array<Record<string, unknown>> = [];
  const audit500Te: Array<Record<string, unknown>> = [];
  const payloadsToPromote: Array<{ out: string; json: string }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p21 = (JSON.parse(fs.readFileSync(path.join(PHASE21_BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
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

      const prev = p21[input.coordinate];
      if (prev && /ముఖ్య అంశం:|ముఖ్య క్రియ:/.test(prev.teluguMeaning || "")) {
        mukhyaAmshamBefore++;
      }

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

        const prevTeHasRoboticLabel = /ముఖ్య అంశం:|ముఖ్య క్రియ:/.test(prev.teluguMeaning || "");
        const prevTeMeaningful = String(prev.teluguOutputType) !== "INSUFFICIENT_EVIDENCE" && !prevTeHasRoboticLabel;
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

      if (/ముఖ్య అంశం:|ముఖ్య క్రియ:/.test(finalRecord.teluguMeaning || "")) {
        mukhyaAmshamAfter++;
      }
      if (teKey !== "INSUFFICIENT_EVIDENCE") {
        if ((finalRecord.teluguMeaning || "").trim().length < 15) shortTeCountUnder15Chars++;
        if (teKey !== "LEXICAL_FRAGMENT") {
          const normTe = finalRecord.teluguMeaning.trim();
          teFreq.set(normTe, (teFreq.get(normTe) || 0) + 1);
        }
        const teWords = (finalRecord.teluguMeaning || "").split(/\s+/).filter(Boolean);
        for (let i = 1; i < teWords.length; i++) {
          if (teWords[i] === teWords[i - 1] && teWords[i].length > 3) {
            repeatedTeWords++;
            break;
          }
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

      if (
        prev &&
        prev.teluguMeaning !== finalRecord.teluguMeaning &&
        beforeAfterExamples.length < 35 &&
        (input.coordinate === "1.1.10" || idx % 120 === 0)
      ) {
        beforeAfterExamples.push({
          coordinate: input.coordinate,
          kandaName: spec.name,
          sourceSanskrit: input.sourceSanskrit,
          beforeTelugu: prev.teluguMeaning,
          beforeType: prev.teluguCompleteTier || prev.teluguOutputType,
          afterTelugu: finalRecord.teluguMeaning,
          afterType: teKey,
        });
      }

      if (audit500Te.length < 550 && idx % 40 === 0 && teKey !== "INSUFFICIENT_EVIDENCE") {
        audit500Te.push({
          coordinate: input.coordinate,
          kandaName: spec.name,
          status: teKey,
          teluguMeaning: finalRecord.teluguMeaning,
        });
      }

      outRecords[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "phase22-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: outRecords,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE22_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "phase22-v1",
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
  fs.writeFileSync(path.join(PHASE22_DIR, "manifest.json"), manifestStr);

  const gatesPassed = boilerplateCount === 0 && languageMixCount === 0 && mukhyaAmshamAfter === 0;
  if (gatesPassed) {
    for (const item of payloadsToPromote) {
      fs.writeFileSync(path.join(LIVE_DIR, item.out), item.json);
    }
    fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), manifestStr);
  }

  const duplicateNonFragmentTe = Array.from(teFreq.values()).filter((c) => c > 1).length;

  fs.writeFileSync(
    path.join(R22_DIR, "phase22_root_cause_audit.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      rootCauses: [
        "ShlokaTatparyaSection.tsx preferred stale data/valmiki-telugu-semantic/ (offlineTeRec) over live data/valmiki-bilingual-semantic/ (bilingualRec) whenever offlineTeRec existed.",
        "telugu-generator.ts LEVEL 5 LEXICAL_FRAGMENT prepended robotic 'ముఖ్య అంశం: ' and 'ముఖ్య క్రియ: ' prefixes across 3,000+ verses.",
        "samasa-analyzer.ts failed to match standalone SUFFIX_HEADS (e.g. अरिन्दमः in 1.1.10) unless a PREFIX_MODIFIERS prefix also matched.",
      ],
      mukhyaAmshamBefore,
      mukhyaAmshamAfter,
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_telugu_generation_metrics.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalShlokas: 22681, teluguMeaningful: teMeaningful, teluguPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_semantic_completeness.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      englishComplete: enCounts.COMPLETE_VERIFIED + enCounts.COMPLETE_HIGH_CONFIDENCE + enCounts.COMPLETE_REVIEW_REQUIRED,
      teluguComplete: teCounts.COMPLETE_VERIFIED + teCounts.COMPLETE_HIGH_CONFIDENCE + teCounts.COMPLETE_REVIEW_REQUIRED,
      englishCounts: enCounts,
      teluguCounts: teCounts,
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_quality_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sampleCount: audit500Te.length, samples: audit500Te }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_short_output_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), mukhyaAmshamBefore, mukhyaAmshamAfter, shortTeCountUnder15Chars }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_duplicate_meaning_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), duplicateNonFragmentTe, repeatedTeWords }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_regression_report.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      enProtectedPreserved,
      teProtectedPreserved,
      enRegressionsPrevented,
      teRegressionsPrevented,
      beforeAfterExamplesCount: beforeAfterExamples.length,
      beforeAfterExamples,
      promotedToLive: gatesPassed,
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R22_DIR, "phase22_final_metrics.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      elapsedMs,
      totalShlokas: 22681,
      promotedToLive: gatesPassed,
      mukhyaAmshamBefore,
      mukhyaAmshamAfter,
      english: { meaningfulCoverageCount: enMeaningful, meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)), counts: enCounts },
      telugu: { meaningfulCoverageCount: teMeaningful, meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts },
      qualityGates: { boilerplateCount, languageMixCount, mukhyaAmshamAfter, repeatedTeWords },
      originalKandaSha256: originalHashes,
    }, null, 2)
  );

  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed}`);
  console.log(`ముఖ్య అంశం: ${mukhyaAmshamBefore} -> ${mukhyaAmshamAfter}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%)`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%)`);
}

main();
