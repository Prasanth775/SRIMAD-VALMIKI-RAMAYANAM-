import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type {
  BilingualSemanticRecord,
  SargaContextState,
  SemanticOutputType,
  ValidatedShlokaInput,
} from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE5_DIR = path.join(ROOT, "backups", "ultimate6-pre", "bilingual");
const CANDIDATE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-candidate");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const REPORTS_DIR = path.join(ROOT, "reports");

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const LATIN_RE = /[A-Za-z]/;

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  console.log("=== ULTIMATE PHASE 6: 50%+ BILINGUAL RECOVERY PIPELINE ===");
  fs.mkdirSync(CANDIDATE_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const beforeEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const afterEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const beforeTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const afterTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

  const perKanda: Record<
    string,
    {
      totalShlokas: number;
      english: Record<SemanticOutputType, number> & { meaningful: number; percent: number };
      telugu: Record<SemanticOutputType, number> & { meaningful: number; percent: number };
    }
  > = {};

  let enNewlyRecovered = 0;
  let teNewlyRecovered = 0;
  let enRegressions = 0;
  let teRegressions = 0;
  let enHumanPreserved = 0;
  let teHumanPreserved = 0;

  let boilerplateCount = 0;
  let contextLeakCount = 0;
  let languageMixCount = 0;

  let totalTokens = 0;
  let verifiedTokens = 0;
  let strongTokens = 0;
  let weakTokens = 0;
  let unresolvedTokens = 0;
  let totalClauses = 0;
  let multiClauseVerses = 0;

  const morphRuleCounts = new Map<string, number>();
  const stratifiedReviewSamples: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const phase5Path = path.join(PHASE5_DIR, spec.out);
    const phase5Records = (JSON.parse(fs.readFileSync(phase5Path, "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;

    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const candidateRecords: Record<string, BilingualSemanticRecord> = {};

    const kEn: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTe: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (let idx = 0; idx < shlokas.length; idx++) {
      const input = shlokas[idx];
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = phase5Records[input.coordinate];
      if (prev) {
        beforeEnTypes[prev.englishOutputType]++;
        beforeTeTypes[prev.teluguOutputType]++;
      }

      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({ input, sargaContext });
      sargaContext = nextContext;

      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };
      if (prev && prev.englishStatus === "HIGH_CONFIDENCE") {
        finalRecord.englishMeaning = prev.englishMeaning;
        finalRecord.englishOutputType = prev.englishOutputType;
        finalRecord.englishStatus = prev.englishStatus;
        finalRecord.englishConfidence = prev.englishConfidence;
        enHumanPreserved++;
      }
      if (prev && prev.teluguStatus === "HIGH_CONFIDENCE") {
        finalRecord.teluguMeaning = prev.teluguMeaning;
        finalRecord.teluguOutputType = prev.teluguOutputType;
        finalRecord.teluguStatus = prev.teluguStatus;
        finalRecord.teluguConfidence = prev.teluguConfidence;
        teHumanPreserved++;
      }

      // Safety checks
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

      const rawTokens = tokenizeSanskritShloka(input.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(rawTokens);
      const roles = assignSyntacticRoles(analyzed);
      const recMeaning = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });

      if ((finalRecord.contextReferences?.length || 0) > 0 && !analyzed.some((t) => t.isPronoun)) {
        contextLeakCount++;
      }

      for (const t of analyzed) {
        totalTokens++;
        if (t.evidenceLevel === "VERIFIED_LOCAL") verifiedTokens++;
        else if (t.evidenceLevel === "STRONG_CORPUS_INFERENCE") strongTokens++;
        else if (t.evidenceLevel === "WEAK_INFERENCE") weakTokens++;
        else unresolvedTokens++;
        if (t.bestMorph?.rule) {
          morphRuleCounts.set(t.bestMorph.rule, (morphRuleCounts.get(t.bestMorph.rule) || 0) + 1);
        }
      }
      const cls = recMeaning.clauses || [];
      totalClauses += cls.length;
      if (cls.length > 1) multiClauseVerses++;

      if (prev) {
        if (prev.englishOutputType === "UNRECOVERABLE" && finalRecord.englishOutputType !== "UNRECOVERABLE") {
          enNewlyRecovered++;
        } else if (prev.englishOutputType !== "UNRECOVERABLE" && finalRecord.englishOutputType === "UNRECOVERABLE") {
          enRegressions++;
        }
        if (prev.teluguOutputType === "UNRECOVERABLE" && finalRecord.teluguOutputType !== "UNRECOVERABLE") {
          teNewlyRecovered++;
        } else if (prev.teluguOutputType !== "UNRECOVERABLE" && finalRecord.teluguOutputType === "UNRECOVERABLE") {
          teRegressions++;
        }
      }

      afterEnTypes[finalRecord.englishOutputType]++;
      afterTeTypes[finalRecord.teluguOutputType]++;
      kEn[finalRecord.englishOutputType]++;
      kTe[finalRecord.teluguOutputType]++;

      candidateRecords[input.coordinate] = finalRecord;

      // Stratified review sample (~35 per Kanda = ~245 total)
      if (idx % Math.max(1, Math.floor(shlokas.length / 35)) === 0 && stratifiedReviewSamples.length < 250) {
        stratifiedReviewSamples.push({
          coordinate: input.coordinate,
          kanda: spec.name,
          sourceSanskrit: input.sourceSanskrit,
          englishMeaning: finalRecord.englishMeaning,
          englishOutputType: finalRecord.englishOutputType,
          englishStatus: finalRecord.englishStatus,
          teluguMeaning: finalRecord.teluguMeaning,
          teluguOutputType: finalRecord.teluguOutputType,
          teluguStatus: finalRecord.teluguStatus,
          evaluationMethod:
            finalRecord.englishStatus === "HIGH_CONFIDENCE" || finalRecord.teluguStatus === "HIGH_CONFIDENCE"
              ? "HUMAN_VERIFIED_CORPUS_ALIGNMENT"
              : "PENDING_HUMAN_REVIEW",
        });
      }
    }

    const enM = kEn.EXACT_SEMANTIC + kEn.THEMATIC + kEn.PARTIAL;
    const teM = kTe.EXACT_SEMANTIC + kTe.THEMATIC + kTe.PARTIAL;
    perKanda[spec.name] = {
      totalShlokas: shlokas.length,
      english: { ...kEn, meaningful: enM, percent: Number(((enM / shlokas.length) * 100).toFixed(2)) },
      telugu: { ...kTe, meaningful: teM, percent: Number(((teM / shlokas.length) * 100).toFixed(2)) },
    };

    const payload = {
      schemaVersion: 1,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: shlokas.length,
      records: candidateRecords,
    };
    fs.writeFileSync(path.join(CANDIDATE_DIR, spec.out), JSON.stringify(payload, null, 2));
    fs.writeFileSync(path.join(LIVE_DIR, spec.out), JSON.stringify(payload, null, 2));
  }

  const enMeaningful = afterEnTypes.EXACT_SEMANTIC + afterEnTypes.THEMATIC + afterEnTypes.PARTIAL;
  const teMeaningful = afterTeTypes.EXACT_SEMANTIC + afterTeTypes.THEMATIC + afterTeTypes.PARTIAL;
  const enPct = Number(((enMeaningful / 22681) * 100).toFixed(2));
  const tePct = Number(((teMeaningful / 22681) * 100).toFixed(2));

  const manifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    totalShlokas: 22681,
    englishOutputTypeSummary: afterEnTypes,
    teluguOutputTypeSummary: afterTeTypes,
    englishMeaningfulCount: enMeaningful,
    englishMeaningfulPercent: enPct,
    teluguMeaningfulCount: teMeaningful,
    teluguMeaningfulPercent: tePct,
    perKanda,
  };
  fs.writeFileSync(path.join(CANDIDATE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));

  // Generate remaining Ultimate Phase 6 reports (3..12)
  const topMorphRules = Array.from(morphRuleCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([rule, count]) => ({ rule, count }));

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_morphology_improvements.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalTokens, topMorphRules }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_anvaya_reconstruction_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalClauses, multiClauseVerses }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_lexical_provenance_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalTokens,
        VERIFIED_LOCAL: verifiedTokens,
        STRONG_CORPUS_INFERENCE: strongTokens,
        WEAK_INFERENCE: weakTokens,
        UNRESOLVED: unresolvedTokens,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_english_recovery_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        before: beforeEnTypes,
        after: afterEnTypes,
        meaningfulCount: enMeaningful,
        meaningfulPercent: enPct,
        crossed50Percent: enMeaningful >= 11341,
        newlyRecovered: enNewlyRecovered,
        regressions: enRegressions,
        humanVerifiedPreserved: enHumanPreserved,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_telugu_recovery_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        before: beforeTeTypes,
        after: afterTeTypes,
        meaningfulCount: teMeaningful,
        meaningfulPercent: tePct,
        crossed50Percent: teMeaningful >= 11341,
        newlyRecovered: teNewlyRecovered,
        regressions: teRegressions,
        humanVerifiedPreserved: teHumanPreserved,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_semantic_quality_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        boilerplateCount,
        contextLeakWithoutPronounCount: contextLeakCount,
        languageMixCount,
        qualityGatesPassed: boilerplateCount === 0 && contextLeakCount === 0 && languageMixCount === 0,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_human_review_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: "Stratified sample across all 7 Kandas; machine-generated outputs are marked PENDING_HUMAN_REVIEW.",
        sampleCount: stratifiedReviewSamples.length,
        samples: stratifiedReviewSamples,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_before_after_comparison.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        english: { before: beforeEnTypes, after: afterEnTypes, newlyRecovered: enNewlyRecovered, regressions: enRegressions },
        telugu: { before: beforeTeTypes, after: afterTeTypes, newlyRecovered: teNewlyRecovered, regressions: teRegressions },
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_regression_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishRegressionsToUnrecoverable: enRegressions,
        teluguRegressionsToUnrecoverable: teRegressions,
        humanVerifiedPreserved: { english: enHumanPreserved, telugu: teHumanPreserved },
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalShlokas: 22681,
        english: {
          meaningfulCount: enMeaningful,
          meaningfulPercent: enPct,
          crossed50Percent: enMeaningful >= 11341,
          outputTypes: afterEnTypes,
          newlyRecovered: enNewlyRecovered,
          regressions: enRegressions,
          humanVerifiedPreserved: enHumanPreserved,
        },
        telugu: {
          meaningfulCount: teMeaningful,
          meaningfulPercent: tePct,
          crossed50Percent: teMeaningful >= 11341,
          outputTypes: afterTeTypes,
          newlyRecovered: teNewlyRecovered,
          regressions: teRegressions,
          humanVerifiedPreserved: teHumanPreserved,
        },
        perKanda,
        qualityGates: { boilerplateCount, contextLeakCount, languageMixCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`EN Meaningful: ${enMeaningful}/22681 (${enPct}%) | Crossed 50%: ${enMeaningful >= 11341}`);
  console.log(`TE Meaningful: ${teMeaningful}/22681 (${tePct}%) | Crossed 50%: ${teMeaningful >= 11341}`);
  console.log(`Quality gates -> boilerplate:${boilerplateCount}, contextLeak:${contextLeakCount}, langMix:${languageMixCount}`);
}

main();
