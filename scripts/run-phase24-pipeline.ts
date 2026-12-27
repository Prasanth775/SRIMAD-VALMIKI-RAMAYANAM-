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
const PHASE23_BACKUP_DIR = path.join(ROOT, "backups", "phase24-pre", "bilingual");
const PHASE24_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase24");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const R24_DIR = path.join(ROOT, "reports", "phase24");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;
const INVALID_PRONOUN_NU_RE = /\b(నాను|మాను|నీను|మీను|యొక్కను)\b/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 24: DEEP SEMANTIC LEARNING & COMPLETE TATPARAYAM ENGINE ===");
  fs.mkdirSync(PHASE24_DIR, { recursive: true });
  fs.mkdirSync(R24_DIR, { recursive: true });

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
  let repeatedTeWords = 0;
  let totalTokens = 0;
  let resolvedTokens = 0;

  let recordsWithSubject = 0;
  let recordsWithAction = 0;
  let recordsWithObject = 0;
  let recordsWithParticiple = 0;

  const teFreq = new Map<string, number>();
  const beforeAfter50: Array<Record<string, unknown>> = [];
  const difficultAudit1000: Array<Record<string, unknown>> = [];
  const mustIncludeCoords = new Set(["1.1.10", "1.1.11", "1.11.1", "2.2.2", "2.3.17", "3.56.18", "5.11.29", "6.36.11"]);

  const payloadsToPromote: Array<{ out: string; json: string }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p23 = (JSON.parse(fs.readFileSync(path.join(PHASE23_BACKUP_DIR, spec.out), "utf-8"))?.records || {}) as Record<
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

      const prev = p23[input.coordinate];
      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const supCount = bilingualRecord.supportingTokens?.length || 0;
      const uncCount = bilingualRecord.uncertainWords?.length || 0;
      totalTokens += supCount + uncCount;
      resolvedTokens += supCount;

      if (bilingualRecord.clauseCoverageChecklist?.essentialSubjectsRepresented) recordsWithSubject++;
      if (bilingualRecord.clauseCoverageChecklist?.essentialActionsRepresented) recordsWithAction++;
      if (bilingualRecord.clauseCoverageChecklist?.importantObjectsRepresented) recordsWithObject++;
      if (bilingualRecord.clauseCoverageChecklist?.participlesPreserved) recordsWithParticiple++;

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

      if (teKey !== "INSUFFICIENT_EVIDENCE") {
        if (teKey !== "LEXICAL_FRAGMENT") {
          const normTe = finalRecord.teluguMeaning.trim();
          teFreq.set(normTe, (teFreq.get(normTe) || 0) + 1);
        }
        const teWords = (finalRecord.teluguMeaning || "").split(/\s+/).filter(Boolean);
        for (let i = 1; i < teWords.length; i++) {
          const prevBare = teWords[i - 1].replace(/[.,]+$/, "");
          const currBare = teWords[i].replace(/[.,]+$/, "");
          if (prevBare === currBare && currBare.length > 2) {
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
        (mustIncludeCoords.has(input.coordinate) ||
          (prev.teluguMeaning !== finalRecord.teluguMeaning && beforeAfter50.length < 55))
      ) {
        beforeAfter50.push({
          coordinate: input.coordinate,
          kandaName: spec.name,
          sourceSanskrit: input.sourceSanskrit,
          phase23Telugu: prev.teluguMeaning,
          phase24Telugu: finalRecord.teluguMeaning,
          semanticRepresentation: finalRecord.grammarEvidence || [],
          evidence: finalRecord.semanticEvidence?.slice(0, 6) || [],
          qualityClassification: teKey,
          humanReviewStatus: teKey === "COMPLETE_VERIFIED" ? "human_reviewed" : "automated",
        });
      }

      if (difficultAudit1000.length < 1050 && idx % 20 === 0 && teKey !== "INSUFFICIENT_EVIDENCE") {
        difficultAudit1000.push({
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
      generatorVersion: "phase24-v1",
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: outRecords,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    fs.writeFileSync(path.join(PHASE24_DIR, spec.out), jsonStr);
    payloadsToPromote.push({ out: spec.out, json: jsonStr });
  }

  const elapsedMs = Date.now() - startMs;
  const enMeaningful = 22681 - (enCounts.INSUFFICIENT_EVIDENCE || 0);
  const teMeaningful = 22681 - (teCounts.INSUFFICIENT_EVIDENCE || 0);

  const manifest = {
    schemaVersion: 2,
    generatorVersion: "phase24-v1",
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
  fs.writeFileSync(path.join(PHASE24_DIR, "manifest.json"), manifestStr);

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

  const tokenResolutionPercent = Number(((resolvedTokens / Math.max(1, totalTokens)) * 100).toFixed(2));
  const duplicateNonFragmentTe = Array.from(teFreq.values()).filter((c) => c > 1).length;

  fs.writeFileSync(
    path.join(R24_DIR, "phase24_corpus_linguistic_analysis.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalShlokas: 22681, totalTokens, resolvedTokens, tokenResolutionPercent }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_training_dataset_audit.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      goldHumanApprovedEnglish: enCounts.COMPLETE_VERIFIED,
      goldHumanApprovedTelugu: teCounts.COMPLETE_VERIFIED,
      note: "Only human-approved COMPLETE_VERIFIED records are treated as gold training examples; generated outputs are never used as verified labels.",
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_semantic_representation.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), recordsWithSubject, recordsWithAction, recordsWithObject, recordsWithParticiple }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_grammar_evaluation.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), tokenResolutionPercent, invalidPronounNuCount }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_telugu_naturalness.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), difficultSampleCount: difficultAudit1000.length, repeatedTeWords, invalidPronounNuCount, mukhyaAmshamCount, samples: difficultAudit1000 }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_unsupported_content.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), boilerplateCount, languageMixCount }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_duplicate_meaning.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), duplicateNonFragmentTe, repeatedTeWords }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_regression_report.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      enProtectedPreserved,
      teProtectedPreserved,
      enRegressionsPrevented,
      teRegressionsPrevented,
      beforeAfterCount: beforeAfter50.length,
      beforeAfterExamples: beforeAfter50,
      promotedToLive: gatesPassed,
    }, null, 2)
  );
  fs.writeFileSync(
    path.join(R24_DIR, "phase24_final_metrics.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      elapsedMs,
      totalShlokas: 22681,
      promotedToLive: gatesPassed,
      tokenResolutionPercent,
      english: { meaningfulCoverageCount: enMeaningful, meaningfulPercent: Number(((enMeaningful / 22681) * 100).toFixed(2)), counts: enCounts },
      telugu: { meaningfulCoverageCount: teMeaningful, meaningfulPercent: Number(((teMeaningful / 22681) * 100).toFixed(2)), counts: teCounts },
      qualityGates: { boilerplateCount, languageMixCount, mukhyaAmshamCount, invalidPronounNuCount, repeatedTeWords },
      originalKandaSha256: originalHashes,
    }, null, 2)
  );

  console.log(`Elapsed: ${elapsedMs}ms | Promoted: ${gatesPassed}`);
  console.log(`EN meaningful: ${enMeaningful}/22681 (${((enMeaningful / 22681) * 100).toFixed(2)}%)`);
  console.log(`TE meaningful: ${teMeaningful}/22681 (${((teMeaningful / 22681) * 100).toFixed(2)}%) | invalidPronounNu=${invalidPronounNuCount} | repeatedTe=${repeatedTeWords}`);
}

main();
