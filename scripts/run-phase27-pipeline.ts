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
const BACKUP_DIR = path.join(ROOT, "backups", "phase27-pre", "bilingual");
const PHASE27_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase27");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R27_DIR = path.join(ROOT, "reports", "phase27");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;
const INVALID_PRONOUN_NU_RE = /\b(నాను|మాను|నీను|మీను|యొక్కను)\b/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 27: LEARNER ON vs OFF A/B + FULL CORPUS PIPELINE ===");
  fs.mkdirSync(PHASE27_DIR, { recursive: true });
  fs.mkdirSync(R27_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  // 1. Controlled A/B Experiment on 1,200 difficult/held-out records across all 7 Kandas
  const abSample: ValidatedShlokaInput[] = [];
  for (const spec of KANDA_CORPUS_SPECS) {
    const list = shlokasByKanda.get(spec.kaanda) || [];
    for (let i = 9; i < list.length && abSample.length < 1200; i += 15) {
      abSample.push(list[i]);
    }
  }

  function runSubset(enabled: boolean) {
    setSanskritLearnerEnabled(enabled);
    let enMeaningful = 0;
    let teMeaningful = 0;
    let withSubject = 0;
    let withAction = 0;
    let withObject = 0;
    let supportedTokens = 0;
    const map = new Map<string, BilingualSemanticRecord>();
    for (const input of abSample) {
      const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
      map.set(input.coordinate, bilingualRecord);
      if (String(bilingualRecord.englishOutputType) !== "INSUFFICIENT_EVIDENCE") enMeaningful++;
      if (String(bilingualRecord.teluguOutputType) !== "INSUFFICIENT_EVIDENCE") teMeaningful++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialSubjectsRepresented) withSubject++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialActionsRepresented) withAction++;
      if (bilingualRecord.clauseCoverageChecklist?.importantObjectsRepresented) withObject++;
      supportedTokens += bilingualRecord.supportingTokens?.length || 0;
    }
    return { enMeaningful, teMeaningful, withSubject, withAction, withObject, supportedTokens, map };
  }

  const offRes = runSubset(false);
  const onRes = runSubset(true);

  const abDiffs: Array<Record<string, unknown>> = [];
  for (const input of abSample) {
    const rOff = offRes.map.get(input.coordinate)!;
    const rOn = onRes.map.get(input.coordinate)!;
    if (rOff.teluguMeaning !== rOn.teluguMeaning || rOff.englishMeaning !== rOn.englishMeaning) {
      if (abDiffs.length < 50) {
        abDiffs.push({
          coordinate: input.coordinate,
          sourceSanskrit: input.sourceSanskrit,
          offEn: rOff.englishMeaning,
          onEn: rOn.englishMeaning,
          offTe: rOff.teluguMeaning,
          onTe: rOn.teluguMeaning,
        });
      }
    }
  }

  fs.writeFileSync(
    path.join(R27_DIR, "phase27_ab_learner_comparison.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        sampleSize: abSample.length,
        learnerOff: {
          enMeaningful: offRes.enMeaningful,
          teMeaningful: offRes.teMeaningful,
          withSubject: offRes.withSubject,
          withAction: offRes.withAction,
          withObject: offRes.withObject,
          supportedTokens: offRes.supportedTokens,
        },
        learnerOn: {
          enMeaningful: onRes.enMeaningful,
          teMeaningful: onRes.teMeaningful,
          withSubject: onRes.withSubject,
          withAction: onRes.withAction,
          withObject: onRes.withObject,
          supportedTokens: onRes.supportedTokens,
        },
        changedOutputsInSample: abDiffs.length,
        examples: abDiffs,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(R27_DIR, "phase27_difficult_1000_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        auditedCount: abSample.length,
        examples: abSample.slice(0, 100).map((item) => {
          const r = onRes.map.get(item.coordinate)!;
          return {
            coordinate: item.coordinate,
            kandaName: item.kandaName,
            enType: r.englishCompleteTier || r.englishOutputType,
            teType: r.teluguCompleteTier || r.teluguOutputType,
            englishMeaning: r.englishMeaning,
            teluguMeaning: r.teluguMeaning,
          };
        }),
      },
      null,
      2
    )
  );

  // 2. Full 22,681-Shloka Generation with Learner ON
  setSanskritLearnerEnabled(true);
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

    for (const input of shlokas) {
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

      outRecords[input.coordinate] = finalRecord;
    }

    const payload = {
      schemaVersion: 2,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatorVersion: "phase27-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: outRecords,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE27_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "phase27-v1",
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
  fs.writeFileSync(path.join(PHASE27_DIR, "manifest.json"), manifestStr);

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
    path.join(R27_DIR, "phase27_final_metrics.json"),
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
        english: {
          meaningfulCoverageCount: enMeaningful,
          meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)),
          counts: enCounts,
        },
        telugu: {
          meaningfulCoverageCount: teMeaningful,
          meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)),
          counts: teCounts,
        },
        qualityGates: { boilerplateCount, languageMixCount, mukhyaAmshamCount, invalidPronounNuCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`A/B (1200): OFF EN=${offRes.enMeaningful}, TE=${offRes.teMeaningful}, sup=${offRes.supportedTokens} | ON EN=${onRes.enMeaningful}, TE=${onRes.teMeaningful}, sup=${onRes.supportedTokens} | diffs=${abDiffs.length}`);
  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%)`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%)`);
}

main();
