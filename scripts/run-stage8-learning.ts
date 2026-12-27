import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import {
  analyzeShlokaStage8,
  extractTrustedHumanGoldDataset,
  trainStage8ModelFromTrainSplit,
} from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage8-sanskrit-learning");
const STAGE6_PRED_PATH = path.join(ROOT, "reports", "stage6-independent-sanskrit-audit", "stage6_210_test_predictions.json");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function getKandaHashes(): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    hashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  return hashes;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const initialHashes = getKandaHashes();

  // 1. Load all 22,681 canonical shlokas
  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const corpusItems = Array.from(shlokasByKanda.values())
    .flat()
    .map((s) => ({
      kaanda: s.kaanda,
      sarga: s.sarga,
      shloka: s.shloka,
      coordinate: s.coordinate,
      text: s.sourceSanskrit,
    }));

  // 2. Load the fixed 210 held-out test coordinates from Stage 6
  const s6 = JSON.parse(fs.readFileSync(STAGE6_PRED_PATH, "utf-8"));
  const heldoutCoords = new Set<string>((s6.predictions || []).map((p: any) => p.coordinate));

  // 3. Stage 5 Baseline & Prioritized Error Analysis on held-out 210 + train/val stats
  const unresolvedFreq = new Map<string, { token: string; count: number; sampleCoords: string[] }>();
  let baseTokens = 0;
  let baseRuleAttested = 0;
  let baseModelPred = 0;
  let baseUnresolved = 0;
  let baseSubjects = 0;
  let baseFiniteVerbs = 0;
  let baseObjects = 0;
  let baseAnvayaUncertain = 0;
  let baseCompetingMorph = 0;

  const heldoutItems = corpusItems.filter((x) => heldoutCoords.has(x.coordinate));
  const baselineParses = new Map<string, ReturnType<typeof understandSanskritShlokaUnified>["understanding"]>();

  let prevKey = "";
  let prevCtx = createInitialSargaContext(1, 1);
  for (const item of heldoutItems) {
    const sKey = `${item.kaanda}.${item.sarga}`;
    if (sKey !== prevKey) {
      prevCtx = createInitialSargaContext(item.kaanda, item.sarga);
      prevKey = sKey;
    }
    const { understanding, nextContext } = understandSanskritShlokaUnified({
      kaanda: item.kaanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.text,
      split: getSargaGroupedSplit(item.kaanda, item.sarga),
      prevContext: prevCtx,
    });
    prevCtx = nextContext;
    baselineParses.set(item.coordinate, understanding);

    for (const t of understanding.tokens) {
      baseTokens++;
      if (t.alternativeCount > 1) baseCompetingMorph++;
      if (t.provenance === "rule_attested") baseRuleAttested++;
      else if (t.modelPredictedPos) baseModelPred++;
      else {
        baseUnresolved++;
        const e = unresolvedFreq.get(t.normalized) || { token: t.normalized, count: 0, sampleCoords: [] };
        e.count++;
        if (e.sampleCoords.length < 5) e.sampleCoords.push(item.coordinate);
        unresolvedFreq.set(t.normalized, e);
      }
    }
    if (understanding.mainSentence.subject.token) baseSubjects++;
    if (understanding.mainSentence.mainVerb.token) baseFiniteVerbs++;
    if (understanding.mainSentence.object.token) baseObjects++;
    if (understanding.anvaya.uncertain) baseAnvayaUncertain++;
  }

  const prioritizedErrors = Array.from(unresolvedFreq.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 50);

  // 4. Train Stage 8 model strictly on train Sarga split (0 leakage)
  const model = trainStage8ModelFromTrainSplit(corpusItems);
  const goldStatus = extractTrustedHumanGoldDataset();

  // 5. Evaluate Stage 8 on held-out 210 shlokas
  let s8Tokens = 0;
  let s8RuleAttested = 0;
  let s8LearnedPred = 0;
  let s8HumanVerified = 0;
  let s8Unresolved = 0;
  let s8PosKnown = 0;
  let s8VibhaktiKnown = 0;
  let s8FiniteVerbs = 0;
  let s8ParticipialPred = 0;
  let s8NominalPred = 0;
  let s8UnresolvedPred = 0;
  let s8Subjects = 0;
  let s8Objects = 0;
  let s8KarakaTokens = 0;
  let s8AnvayaUncertain = 0;
  let s8CompMorph = 0;

  for (const item of heldoutItems) {
    const baseU = baselineParses.get(item.coordinate)!;
    const s8 = analyzeShlokaStage8({
      understanding: baseU,
      split: getSargaGroupedSplit(item.kaanda, item.sarga),
      model,
      goldRecords: goldStatus.goldRecords,
    });

    for (const t of s8.tokens) {
      s8Tokens++;
      if (t.alternativeCount > 1) s8CompMorph++;
      if (t.evidenceCategory === "rule_attested") s8RuleAttested++;
      else if (t.evidenceCategory === "learned_prediction") s8LearnedPred++;
      else if (t.evidenceCategory === "human_verified") s8HumanVerified++;
      else s8Unresolved++;

      if (t.pos && t.pos !== "unknown") s8PosKnown++;
      if (t.vibhakti !== null) s8VibhaktiKnown++;
      if (t.karaka) s8KarakaTokens++;
    }
    if (s8.predicateType === "finite_verb") s8FiniteVerbs++;
    else if (s8.predicateType === "participial_predicate") s8ParticipialPred++;
    else if (s8.predicateType === "nominal_copular") s8NominalPred++;
    else s8UnresolvedPred++;

    if (s8.subjectToken) s8Subjects++;
    if (s8.objectToken) s8Objects++;
    if (s8.anvayaUncertain) s8AnvayaUncertain++;
  }

  const finalHashes = getKandaHashes();
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const now = new Date().toISOString();

  const pct = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);

  fs.writeFileSync(
    path.join(OUT_DIR, "baseline-metrics.json"),
    JSON.stringify(
      {
        generatedAt: now,
        heldoutSampleSize: heldoutItems.length,
        totalTokens: baseTokens,
        ruleAttestedTokens: baseRuleAttested,
        ruleAttestedPercent: pct(baseRuleAttested, baseTokens),
        modelPredictedTokens: baseModelPred,
        modelPredictedPercent: pct(baseModelPred, baseTokens),
        unresolvedTokens: baseUnresolved,
        unresolvedPercent: pct(baseUnresolved, baseTokens),
        competingMorphAnalyses: baseCompetingMorph,
        subjectsIdentified: baseSubjects,
        finiteVerbsIdentified: baseFiniteVerbs,
        objectsIdentified: baseObjects,
        uncertainAnvaya: baseAnvayaUncertain,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "prioritized-error-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        heldoutSampleSize: heldoutItems.length,
        uniqueUnresolvedTokens: unresolvedFreq.size,
        missingFiniteVerbs: heldoutItems.length - baseFiniteVerbs,
        missingSubjects: heldoutItems.length - baseSubjects,
        uncertainAnvayaCount: baseAnvayaUncertain,
        topPrioritizedUnresolvedTokens: prioritizedErrors,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "learning-improvements.json"),
    JSON.stringify(
      {
        generatedAt: now,
        strictSplitCounts: {
          totalCanonicalShlokas: corpusItems.length,
          trainShlokas: model.trainShlokasCount,
          validationShlokas: model.validationShlokasCount,
          testShlokas: model.testShlokasCount,
        },
        learnedModelStats: {
          suffixPosPriorsCount: Object.keys(model.suffixPosPriors).length,
          bigramPosPriorsCount: Object.keys(model.bigramPosPriors).length,
          humanGoldUsedCount: model.humanGoldUsedCount,
        },
        ruleRefinementsAdded: [
          "Indefinite enclitic pronoun stripping (-चित्, -चन)",
          "Visarga-sandhi -ओ (-अः before voiced consonant) masculine nominative singular",
          "Irregular & kta participle recognition (सन्, निर्मिता, प्रसन्न, -िता/-ता/-ितम्)",
          "Explicit predicate classification: finite_verb vs participial_predicate vs nominal_copular vs unresolved",
        ],
        beforeVsAfterHeldout210: {
          ruleAttestedPercent: { before: pct(baseRuleAttested, baseTokens), after: pct(s8RuleAttested, s8Tokens) },
          learnedPredictedPercent: { before: pct(baseModelPred, baseTokens), after: pct(s8LearnedPred, s8Tokens) },
          unresolvedPercent: { before: pct(baseUnresolved, baseTokens), after: pct(s8Unresolved, s8Tokens) },
          subjectsIdentified: { before: baseSubjects, after: s8Subjects },
          predicatesIdentified: {
            beforeFiniteOnly: baseFiniteVerbs,
            afterTotalResolved: s8FiniteVerbs + s8ParticipialPred + s8NominalPred,
            breakdown: {
              finite_verb: s8FiniteVerbs,
              participial_predicate: s8ParticipialPred,
              nominal_copular: s8NominalPred,
              unresolved: s8UnresolvedPred,
            },
          },
        },
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "heldout-evaluation.json"),
    JSON.stringify(
      {
        generatedAt: now,
        heldoutSampleSize: heldoutItems.length,
        humanVerifiedReferencesAvailable: goldStatus.independentlyVerifiedCount,
        note: "0 INDEPENDENTLY_VERIFIED human gold references exist yet. Reporting structural coverage and uncertainty separately without claiming gold accuracy.",
        dimensions: {
          tokenizationCoverage: { totalTokens: s8Tokens, status: "structural_only_no_human_gold" },
          morphologicalResolution: {
            ruleAttested: s8RuleAttested,
            learnedPrediction: s8LearnedPred,
            humanVerified: s8HumanVerified,
            unresolved: s8Unresolved,
            competingAnalyses: s8CompMorph,
            humanVerifiedAccuracy: null,
          },
          posCoverage: { posKnownTokens: s8PosKnown, percent: pct(s8PosKnown, s8Tokens), humanVerifiedAccuracy: null },
          vibhaktiCoverage: { vibhaktiKnownTokens: s8VibhaktiKnown, percent: pct(s8VibhaktiKnown, s8Tokens), humanVerifiedAccuracy: null },
          verbAndPredicateCoverage: {
            finiteVerbs: s8FiniteVerbs,
            participialPredicates: s8ParticipialPred,
            nominalCopular: s8NominalPred,
            unresolvedPredicates: s8UnresolvedPred,
            humanVerifiedAccuracy: null,
          },
          karakaCoverage: { karakaTaggedTokens: s8KarakaTokens, humanVerifiedAccuracy: null },
          svoCoverage: { subjects: s8Subjects, predicates: s8FiniteVerbs + s8ParticipialPred + s8NominalPred, objects: s8Objects, humanVerifiedAccuracy: null },
          anvayaCertainty: { total: heldoutItems.length, uncertainAnvaya: s8AnvayaUncertain, humanVerifiedAccuracy: null },
          completeSentenceInterpretation: { humanVerifiedAccuracy: null, validated: false },
        },
        originalKandaSha256Verified: hashesUnchanged,
        originalKandaSha256: finalHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "human-gold-dataset-status.json"),
    JSON.stringify(
      {
        generatedAt: now,
        totalInStage7Queue: goldStatus.totalInReviewQueue,
        trustedIndependentlyVerifiedGoldCount: goldStatus.independentlyVerifiedCount,
        excludedFromTrainingGold: goldStatus.excludedCounts,
        policy: "Only INDEPENDENTLY_VERIFIED records from Stage 7 may enter the trusted gold dataset. PENDING, IN_REVIEW, HUMAN_CORRECTED, DISPUTED, and INSUFFICIENT_EVIDENCE are strictly excluded.",
      },
      null,
      2
    ),
    "utf-8"
  );

  const md = `# Stage 8 — Evidence-Based Sanskrit Learning Improvement

**Generated:** ${now}  
**Corpus:** ${corpusItems.length} canonical shlokas (Train: ${model.trainShlokasCount}, Validation: ${model.validationShlokasCount}, Test: ${model.testShlokasCount})  
**Original 7 Kanda SHA-256 Unchanged:** \`${hashesUnchanged}\`

---

## 1. Held-Out 210 Shloka Improvements (Coverage & Uncertainty — NOT Gold Accuracy)
- **Rule-Attested Tokens:** ${pct(baseRuleAttested, baseTokens)}% → **${pct(s8RuleAttested, s8Tokens)}%** (${baseRuleAttested} → ${s8RuleAttested} / ${s8Tokens})
- **Learned Predictions (Train-Only Priors):** ${pct(baseModelPred, baseTokens)}% → **${pct(s8LearnedPred, s8Tokens)}%** (${baseModelPred} → ${s8LearnedPred} / ${s8Tokens})
- **Unresolved Tokens:** ${pct(baseUnresolved, baseTokens)}% → **${pct(s8Unresolved, s8Tokens)}%** (${baseUnresolved} → ${s8Unresolved} / ${s8Tokens})
- **Subjects Identified:** ${baseSubjects} → **${s8Subjects} / ${heldoutItems.length}**
- **Predicates Classified:** Finite Verbs = ${s8FiniteVerbs}, Participial Predicates = ${s8ParticipialPred}, Nominal Copular = ${s8NominalPred}, Unresolved = ${s8UnresolvedPred} (up from ${baseFiniteVerbs} finite-only)

## 2. Human-Verified Gold Status & Validation Truthfulness
- **INDEPENDENTLY_VERIFIED Gold Records:** \`${goldStatus.independentlyVerifiedCount}\` (all ${goldStatus.totalInReviewQueue} Stage 7 records remain \`PENDING\`).
- **Complete Sentence Understanding Validated:** \`false\` — human-verified accuracy is \`null\` across all 9 evaluation dimensions until real Sanskrit experts submit independent approvals.
- **Sanskrit Mastery Claimed:** No.
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage8-final-summary.md"), md, "utf-8");

  console.log(
    `Stage 8 Complete: Corpus=${corpusItems.length} (Train=${model.trainShlokasCount}, Val=${model.validationShlokasCount}, Test=${model.testShlokasCount}) | Unresolved=${pct(baseUnresolved, baseTokens)}%->${pct(s8Unresolved, s8Tokens)}% | Gold=${goldStatus.independentlyVerifiedCount} | HashesOK=${hashesUnchanged}`
  );
}

main();
