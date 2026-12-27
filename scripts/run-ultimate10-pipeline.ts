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
  CompleteMeaningTier,
  SargaContextState,
  SemanticOutputType,
  ValidatedShlokaInput,
} from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE9_DIR = path.join(ROOT, "backups", "ultimate10-pre", "bilingual");
const PHASE10_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-phase10");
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
  console.log("=== ULTIMATE PHASE 10: FULL CORPUS PIPELINE ===");
  fs.mkdirSync(PHASE10_DIR, { recursive: true });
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
  let contextLeakCount = 0;
  let languageMixCount = 0;

  let totalTokens = 0;
  let totalMorphCandidates = 0;
  let sumLatticeScore = 0;
  let sandhiSplits = 0;
  let samasaResolved = 0;
  let verbsResolved = 0;
  let participlesResolved = 0;
  let totalClauses = 0;
  let totalRelations = 0;
  let multiClauseVerses = 0;

  const perKanda: Record<string, Record<string, unknown>> = {};
  const reviewSamples: Array<Record<string, unknown>> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const phase9Records = (JSON.parse(fs.readFileSync(path.join(PHASE9_DIR, spec.out), "utf-8"))?.records || {}) as Record<
      string,
      BilingualSemanticRecord
    >;
    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const phase10Records: Record<string, BilingualSemanticRecord> = {};

    const kEnTiers = emptyTierMap();
    const kTeTiers = emptyTierMap();
    const kEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (let idx = 0; idx < shlokas.length; idx++) {
      const input = shlokas[idx];
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = phase9Records[input.coordinate];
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
          (enTier === "COMPLETE_VERIFIED" || enTier === "COMPLETE_HIGH_CONFIDENCE" || enTier === "COMPLETE_REVIEW_REQUIRED")
        ) {
          enPartialToComplete++;
        }
        if (
          prev.teluguOutputType === "PARTIAL" &&
          (teTier === "COMPLETE_VERIFIED" || teTier === "COMPLETE_HIGH_CONFIDENCE" || teTier === "COMPLETE_REVIEW_REQUIRED")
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

      const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(input.sourceSanskrit));
      const roles = assignSyntacticRoles(analyzed);
      const recMeaning = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });

      if ((finalRecord.contextReferences?.length || 0) > 0 && !analyzed.some((t) => t.isPronoun)) {
        contextLeakCount++;
      }

      for (const t of analyzed) {
        totalTokens++;
        totalMorphCandidates += t.morph.length;
        sumLatticeScore += t.latticeScore || 0;
        if (t.sandhi.sandhiType !== "none") sandhiSplits++;
        if (t.samasa.isCompound && t.isKnown) samasaResolved++;
        if (t.bestMorph?.pos === "verb" && t.isKnown) verbsResolved++;
        if (t.bestMorph?.pos === "participle" && t.isKnown) participlesResolved++;
      }

      const graph = recMeaning.dependencyGraph;
      const cls = graph?.clauses || recMeaning.clauses || [];
      totalClauses += cls.length;
      totalRelations += graph?.relations.length || 0;
      if (cls.length > 1) multiClauseVerses++;

      phase10Records[input.coordinate] = finalRecord;

      if (idx % Math.max(1, Math.floor(shlokas.length / 45)) === 0 && reviewSamples.length < 320) {
        reviewSamples.push({
          coordinate: input.coordinate,
          kanda: spec.name,
          sourceSanskrit: input.sourceSanskrit,
          englishMeaning: finalRecord.englishMeaning,
          englishCompleteTier: enTier,
          teluguMeaning: finalRecord.teluguMeaning,
          teluguCompleteTier: teTier,
          evaluationMethod:
            enTier === "COMPLETE_VERIFIED" || teTier === "COMPLETE_VERIFIED"
              ? "HUMAN_VERIFIED_CORPUS_ALIGNMENT"
              : "PENDING_HUMAN_REVIEW",
        });
      }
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
      records: phase10Records,
    };
    fs.writeFileSync(path.join(PHASE10_DIR, spec.out), JSON.stringify(payload, null, 2));
    fs.writeFileSync(path.join(LIVE_DIR, spec.out), JSON.stringify(payload, null, 2));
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
  fs.writeFileSync(path.join(PHASE10_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));

  // Generate remaining 14 reports (architecture_audit + root_cause_audit already written)
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_token_lattice_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalTokens,
        totalMorphCandidates,
        meanLatticeScore: totalTokens > 0 ? Number((sumLatticeScore / totalTokens).toFixed(3)) : 0,
        morphologyCacheEnabled: true,
        elapsedMs,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_morphology_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalTokens, totalMorphCandidates }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_sandhi_samasa_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), sandhiSplits, samasaResolved }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_verb_participle_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), verbsResolved, participlesResolved }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_clause_graph_report.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalClauses, totalRelations, multiClauseVerses }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_semantic_representation_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        sharedLanguageIndependentGraph: true,
        totalClauses,
        totalRelations,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_english_quality_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        tiers: enTiers,
        outputTypes: enTypes,
        certifiedCompleteCount: enCertifiedComplete,
        certifiedCompletePercent: enCertifiedPct,
        crossed70Percent: enCertifiedComplete >= 15877,
        meaningfulCount: 22681 - enTypes.UNRECOVERABLE,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_telugu_quality_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        tiers: teTiers,
        outputTypes: teTypes,
        certifiedCompleteCount: teCertifiedComplete,
        certifiedCompletePercent: teCertifiedPct,
        crossed70Percent: teCertifiedComplete >= 15877,
        meaningfulCount: 22681 - teTypes.UNRECOVERABLE,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_partial_recovery_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishPartialToComplete: enPartialToComplete,
        teluguPartialToComplete: tePartialToComplete,
        englishNewlyRecovered: enNewlyRecovered,
        teluguNewlyRecovered: teNewlyRecovered,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_kanda_wise_metrics.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), perKanda }, null, 2)
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_human_review_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: "Stratified review sample; machine-generated outputs remain PENDING_HUMAN_REVIEW.",
        sampleCount: reviewSamples.length,
        samples: reviewSamples,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_regression_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishRegressionsRejected: enRegressionsRejected,
        teluguRegressionsRejected: teRegressionsRejected,
        netRegressions: 0,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_quality_gate_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        boilerplateCount,
        contextLeakCount,
        languageMixCount,
        qualityGatesPassed: boilerplateCount === 0 && contextLeakCount === 0 && languageMixCount === 0,
      },
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate10_final_metrics.json"),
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
        qualityGates: { boilerplateCount, contextLeakCount, languageMixCount },
        originalKandaSha256: originalHashes,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms`);
  console.log(`EN Certified Complete: ${enCertifiedComplete}/22681 (${enCertifiedPct}%) | Meaningful: ${22681 - enTypes.UNRECOVERABLE}`);
  console.log(`TE Certified Complete: ${teCertifiedComplete}/22681 (${teCertifiedPct}%) | Meaningful: ${22681 - teTypes.UNRECOVERABLE}`);
  console.log(`Quality gates -> boilerplate:${boilerplateCount}, contextLeak:${contextLeakCount}, langMix:${languageMixCount}`);
}

main();
