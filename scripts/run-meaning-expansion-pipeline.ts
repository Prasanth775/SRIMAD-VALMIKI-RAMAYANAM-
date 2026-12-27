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
const BACKUP_DIR = path.join(ROOT, "backups", "meaning-expansion-pre", "bilingual");
const BASELINE_DIR = path.join(ROOT, "backups", "recovery-mission-pre", "bilingual");
const OUT_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-expanded");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R_DIR = path.join(ROOT, "reports", "meaning-expansion");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;
const INVALID_PRONOUN_NU_RE = /\b(నాను|మాను|నీను|మీను|యొక్కను)\b/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function backupLiveDataset() {
  if (fs.existsSync(BACKUP_DIR) && fs.readdirSync(BACKUP_DIR).some((f) => f.endsWith(".json"))) {
    return;
  }
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  for (const file of fs.readdirSync(LIVE_DIR)) {
    if (file.endsWith(".json")) {
      fs.copyFileSync(path.join(LIVE_DIR, file), path.join(BACKUP_DIR, file));
    }
  }
}

function main() {
  const startMs = Date.now();
  console.log("=== COMPLETE SHLOKA MEANING EXPANSION ENGINE: 22,681 PIPELINE ===");
  backupLiveDataset();
  fs.mkdirSync(OUT_DIR, { recursive: true });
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

  let totalShlokas = 0;
  let enProtectedPreserved = 0;
  let teProtectedPreserved = 0;
  let enRegressionsPrevented = 0;
  let teRegressionsPrevented = 0;
  let boilerplateCount = 0;
  let languageMixCount = 0;
  let mukhyaAmshamCount = 0;
  let invalidPronounNuCount = 0;

  let prevEnWordsTotal = 0;
  let newEnWordsTotal = 0;
  let prevTeWordsTotal = 0;
  let newTeWordsTotal = 0;

  const beforeAfter100: Array<{
    coordinate: string;
    kandaName: string;
    sourceSanskrit: string;
    prevEn: string;
    newEn: string;
    prevTe: string;
    newTe: string;
    enStatus: string;
    teStatus: string;
  }> = [];
  const perKandaComparisonCount = new Map<number, number>();

  for (const spec of KANDA_CORPUS_SPECS) {
    const shlokas = shlokasByKanda.get(spec.kaanda) || [];
    const prevFile = fs.existsSync(path.join(BASELINE_DIR, spec.out))
      ? path.join(BASELINE_DIR, spec.out)
      : path.join(BACKUP_DIR, spec.out);
    const prevParsed = fs.existsSync(prevFile)
      ? JSON.parse(fs.readFileSync(prevFile, "utf-8"))
      : null;
    const prevMap = new Map<string, BilingualSemanticRecord>();
    if (prevParsed?.records && !Array.isArray(prevParsed.records)) {
      for (const [k, v] of Object.entries(prevParsed.records as Record<string, BilingualSemanticRecord>)) {
        prevMap.set(k, v);
      }
    }

    const outRecordsMap: Record<string, BilingualSemanticRecord> = {};
    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const s of shlokas) {
      totalShlokas++;
      if (s.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = s.sarga;
      }
      const input: ValidatedShlokaInput = {
        kaanda: s.kaanda,
        kandaName: spec.name,
        sarga: s.sarga,
        shloka: s.shloka,
        coordinate: s.coordinate,
        sourceSanskrit: s.sourceSanskrit,
      };

      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const prev = prevMap.get(s.coordinate);
      let finalRec: BilingualSemanticRecord = { ...bilingualRecord };

      if (prev) {
        const prevEnTier = prev.englishCompleteTier || "PARTIAL";
        const prevTeTier = prev.teluguCompleteTier || "PARTIAL";
        const prevEnProtected = prevEnTier === "COMPLETE_VERIFIED" || prevEnTier === "COMPLETE_HIGH_CONFIDENCE";
        const prevTeProtected = prevTeTier === "COMPLETE_VERIFIED" || prevTeTier === "COMPLETE_HIGH_CONFIDENCE";

        if (prevEnProtected) {
          finalRec.englishMeaning = prev.englishMeaning;
          finalRec.englishOutputType = prev.englishOutputType;
          finalRec.englishStatus = prev.englishStatus;
          finalRec.englishCompleteTier = prev.englishCompleteTier;
          finalRec.englishConfidence = prev.englishConfidence;
          enProtectedPreserved++;
        } else if (
          String(prev.englishOutputType) !== "INSUFFICIENT_EVIDENCE" &&
          String(finalRec.englishOutputType) === "INSUFFICIENT_EVIDENCE"
        ) {
          finalRec.englishMeaning = prev.englishMeaning;
          finalRec.englishOutputType = prev.englishOutputType;
          finalRec.englishStatus = prev.englishStatus;
          finalRec.englishCompleteTier = prev.englishCompleteTier;
          finalRec.englishConfidence = prev.englishConfidence;
          enRegressionsPrevented++;
        }

        if (prevTeProtected) {
          finalRec.teluguMeaning = prev.teluguMeaning;
          finalRec.teluguOutputType = prev.teluguOutputType;
          finalRec.teluguStatus = prev.teluguStatus;
          finalRec.teluguCompleteTier = prev.teluguCompleteTier;
          finalRec.teluguConfidence = prev.teluguConfidence;
          teProtectedPreserved++;
        } else if (
          String(prev.teluguOutputType) !== "INSUFFICIENT_EVIDENCE" &&
          String(finalRec.teluguOutputType) === "INSUFFICIENT_EVIDENCE"
        ) {
          finalRec.teluguMeaning = prev.teluguMeaning;
          finalRec.teluguOutputType = prev.teluguOutputType;
          finalRec.teluguStatus = prev.teluguStatus;
          finalRec.teluguCompleteTier = prev.teluguCompleteTier;
          finalRec.teluguConfidence = prev.teluguConfidence;
          teRegressionsPrevented++;
        }
      }

      if (hasProhibitedFiller(finalRec.teluguMeaning) || hasProhibitedEnglishFiller(finalRec.englishMeaning)) {
        boilerplateCount++;
      }
      if (
        (finalRec.teluguMeaning && (DEVANAGARI_RE.test(finalRec.teluguMeaning) || LATIN_RE.test(finalRec.teluguMeaning))) ||
        (finalRec.englishMeaning && (DEVANAGARI_RE.test(finalRec.englishMeaning) || TELUGU_RE.test(finalRec.englishMeaning)))
      ) {
        languageMixCount++;
      }
      if (finalRec.teluguMeaning.includes("ముఖ్య అంశం:")) mukhyaAmshamCount++;
      if (INVALID_PRONOUN_NU_RE.test(finalRec.teluguMeaning)) invalidPronounNuCount++;

      const enTier =
        String(finalRec.englishOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : finalRec.englishCompleteTier || String(finalRec.englishOutputType);
      const teTier =
        String(finalRec.teluguOutputType) === "INSUFFICIENT_EVIDENCE"
          ? "INSUFFICIENT_EVIDENCE"
          : finalRec.teluguCompleteTier || String(finalRec.teluguOutputType);

      enCounts[enTier] = (enCounts[enTier] || 0) + 1;
      teCounts[teTier] = (teCounts[teTier] || 0) + 1;

      prevEnWordsTotal += (prev?.englishMeaning || "").split(/\s+/).filter(Boolean).length;
      newEnWordsTotal += (finalRec.englishMeaning || "").split(/\s+/).filter(Boolean).length;
      prevTeWordsTotal += (prev?.teluguMeaning || "").split(/\s+/).filter(Boolean).length;
      newTeWordsTotal += (finalRec.teluguMeaning || "").split(/\s+/).filter(Boolean).length;

      const kCount = perKandaComparisonCount.get(s.kaanda) || 0;
      const changed =
        prev &&
        (prev.englishMeaning !== finalRec.englishMeaning || prev.teluguMeaning !== finalRec.teluguMeaning);
      if (changed && kCount < 18 && beforeAfter100.length < 120) {
        perKandaComparisonCount.set(s.kaanda, kCount + 1);
        beforeAfter100.push({
          coordinate: s.coordinate,
          kandaName: spec.name,
          sourceSanskrit: s.sourceSanskrit,
          prevEn: prev!.englishMeaning,
          newEn: finalRec.englishMeaning,
          prevTe: prev!.teluguMeaning,
          newTe: finalRec.teluguMeaning,
          enStatus: enTier,
          teStatus: teTier,
        });
      }

      outRecordsMap[s.coordinate] = finalRec;
    }

    const outPayload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "meaning-expansion-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: Object.keys(outRecordsMap).length,
      records: outRecordsMap,
    };
    fs.writeFileSync(path.join(OUT_DIR, spec.out), JSON.stringify(outPayload, null, 2), "utf-8");
  }

  const enMeaningful = totalShlokas - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = totalShlokas - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const gatesPassed =
    totalShlokas === 22681 &&
    boilerplateCount === 0 &&
    languageMixCount === 0 &&
    mukhyaAmshamCount === 0 &&
    invalidPronounNuCount === 0 &&
    enProtectedPreserved >= 62 &&
    teProtectedPreserved >= 80;

  if (gatesPassed) {
    for (const spec of KANDA_CORPUS_SPECS) {
      fs.copyFileSync(path.join(OUT_DIR, spec.out), path.join(LIVE_DIR, spec.out));
    }
  }

  const metrics = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - startMs,
    totalShlokas,
    promotedToLive: gatesPassed,
    enProtectedPreserved,
    teProtectedPreserved,
    enRegressionsPrevented,
    teRegressionsPrevented,
    wordCountStats: {
      avgPrevEnWords: Number((prevEnWordsTotal / totalShlokas).toFixed(2)),
      avgNewEnWords: Number((newEnWordsTotal / totalShlokas).toFixed(2)),
      avgPrevTeWords: Number((prevTeWordsTotal / totalShlokas).toFixed(2)),
      avgNewTeWords: Number((newTeWordsTotal / totalShlokas).toFixed(2)),
    },
    english: {
      meaningfulCoverageCount: enMeaningful,
      meaningfulPercent: Number(((enMeaningful / totalShlokas) * 100).toFixed(2)),
      counts: enCounts,
    },
    telugu: {
      meaningfulCoverageCount: teMeaningful,
      meaningfulPercent: Number(((teMeaningful / totalShlokas) * 100).toFixed(2)),
      counts: teCounts,
    },
    qualityGates: {
      boilerplateCount,
      languageMixCount,
      mukhyaAmshamCount,
      invalidPronounNuCount,
    },
    beforeAfterCount: beforeAfter100.length,
    originalKandaSha256: originalHashes,
  };

  fs.writeFileSync(
    path.join(R_DIR, "expansion_before_after_100.json"),
    JSON.stringify({ count: beforeAfter100.length, comparisons: beforeAfter100 }, null, 2),
    "utf-8"
  );
  fs.writeFileSync(path.join(R_DIR, "expansion_final_metrics.json"), JSON.stringify(metrics, null, 2), "utf-8");

  console.log(
    `Elapsed: ${metrics.elapsedMs}ms | Promoted: ${gatesPassed} | Before/After: ${beforeAfter100.length} | EN meaningful: ${enMeaningful}/${totalShlokas} (${metrics.english.meaningfulPercent}%) | TE meaningful: ${teMeaningful}/${totalShlokas} (${metrics.telugu.meaningfulPercent}%) | AvgWords EN ${metrics.wordCountStats.avgPrevEnWords}->${metrics.wordCountStats.avgNewEnWords}, TE ${metrics.wordCountStats.avgPrevTeWords}->${metrics.wordCountStats.avgNewTeWords}`
  );
  console.log(`Quality gates:`, metrics.qualityGates);
}

main();
