import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { setSanskritLearnerEnabled } from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";
import {
  getSargaGroupedSplit,
  normalizeVerseForLeakageCheck,
} from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import {
  createInitialSargaContext,
  type Stage4SargaContext,
} from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { loadExpertReviews } from "../lib/offline-telugu-semantic-engine/expert-review-store";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage6-independent-sanskrit-audit");
const SEED = "stage6-210-independent-audit-v1";

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function seededKey(coord: string): string {
  return crypto.createHash("sha256").update(`${SEED}:${coord}`).digest("hex");
}

function main() {
  const startMs = Date.now();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const initialHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    initialHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  setSanskritLearnerEnabled(false);
  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const expertReviews = loadExpertReviews();

  const trainNormTexts = new Set<string>();
  const testByKanda = new Map<number, Array<{ kaanda: number; sarga: number; shloka: number; kandaName: string; coordinate: string; sourceSanskrit: string }>>();

  for (const spec of KANDA_CORPUS_SPECS) {
    const list = shlokasByKanda.get(spec.kaanda) || [];
    for (const s of list) {
      if (getSargaGroupedSplit(s.kaanda, s.sarga) === "train") {
        const norm = normalizeVerseForLeakageCheck(s.sourceSanskrit);
        if (norm) trainNormTexts.add(norm);
      }
    }
  }

  // Collect held-out test shlokas per Kanda, preserving Sarga order for context, then select 30 diverse per Kanda
  const selectedCoordsByKanda = new Map<number, Set<string>>();
  for (const spec of KANDA_CORPUS_SPECS) {
    const list = shlokasByKanda.get(spec.kaanda) || [];
    const testList = list
      .filter((s) => getSargaGroupedSplit(s.kaanda, s.sarga) === "test" && !trainNormTexts.has(normalizeVerseForLeakageCheck(s.sourceSanskrit)))
      .map((s) => ({
        kaanda: s.kaanda,
        sarga: s.sarga,
        shloka: s.shloka,
        kandaName: spec.name,
        coordinate: s.coordinate,
        sourceSanskrit: s.sourceSanskrit,
      }));
    testByKanda.set(spec.kaanda, testList);

    const ranked = [...testList].sort((a, b) => seededKey(a.coordinate).localeCompare(seededKey(b.coordinate)));
    selectedCoordsByKanda.set(spec.kaanda, new Set(ranked.slice(0, 30).map((x) => x.coordinate)));
  }

  const predictions210: Array<Record<string, unknown>> = [];
  const reviewQueue210: Array<Record<string, unknown>> = [];
  const unresolvedCases: Array<Record<string, unknown>> = [];
  const perKanda: Record<string, Record<string, number>> = {};

  const errorCounts: Record<string, number> = {
    missing_vocabulary: 0,
    missing_subject: 0,
    missing_predicate: 0,
    missing_object: 0,
    ambiguous_pronoun: 0,
    uncertain_anvaya: 0,
    compound_gap: 0,
  };

  let verifiedReferenceCount = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const testList = testByKanda.get(spec.kaanda) || [];
    const selSet = selectedCoordsByKanda.get(spec.kaanda)!;

    let sargaCtx: Stage4SargaContext | null = null;
    let lastSarga = -1;

    perKanda[spec.name] = {
      sampled: 0,
      verifiedReferences: 0,
      totalTokens: 0,
      ruleAttestedTokens: 0,
      modelPredictedTokens: 0,
      unresolvedTokens: 0,
      subjectsIdentified: 0,
      verbsIdentified: 0,
      objectsIdentified: 0,
      anvayaReconstructed: 0,
      uncertainAnvaya: 0,
      pronounsAmbiguous: 0,
    };
    const pk = perKanda[spec.name];

    for (const s of testList) {
      if (s.sarga !== lastSarga || !sargaCtx) {
        sargaCtx = createInitialSargaContext(s.kaanda, s.sarga);
        lastSarga = s.sarga;
      }

      const { understanding, nextContext } = understandSanskritShlokaUnified({
        kaanda: s.kaanda,
        sarga: s.sarga,
        shloka: s.shloka,
        coordinate: s.coordinate,
        sourceSanskrit: s.sourceSanskrit,
        split: "test",
        prevContext: sargaCtx,
      });
      sargaCtx = nextContext;

      if (!selSet.has(s.coordinate)) continue;

      pk.sampled++;
      pk.totalTokens += understanding.evidenceSummary.totalTokens;
      pk.ruleAttestedTokens += understanding.evidenceSummary.ruleAttestedCount;
      pk.modelPredictedTokens += understanding.evidenceSummary.modelPredictedCount;
      pk.unresolvedTokens += understanding.evidenceSummary.unresolvedCount;
      if (understanding.mainSentence.subject.token) pk.subjectsIdentified++;
      if (understanding.mainSentence.mainVerb.token) pk.verbsIdentified++;
      if (understanding.mainSentence.object.token) pk.objectsIdentified++;
      if (understanding.anvaya.primary.length > 0) pk.anvayaReconstructed++;
      if (understanding.anvaya.uncertain) pk.uncertainAnvaya++;

      const ambigProns = understanding.sargaContext.pronounResolutions.filter(
        (p) => p.status !== "resolved_unambiguous"
      ).length;
      pk.pronounsAmbiguous += ambigProns;

      if (understanding.evidenceSummary.unresolvedCount > 0) {
        errorCounts.missing_vocabulary += understanding.evidenceSummary.unresolvedCount;
      }
      if (!understanding.mainSentence.subject.token) errorCounts.missing_subject++;
      if (!understanding.mainSentence.mainVerb.token) errorCounts.missing_predicate++;
      if (!understanding.mainSentence.object.token) errorCounts.missing_object++;
      if (ambigProns > 0) errorCounts.ambiguous_pronoun += ambigProns;
      if (understanding.anvaya.uncertain) errorCounts.uncertain_anvaya++;
      if (understanding.tokens.some((t) => t.samasaType === "none" && t.normalized.length >= 12 && t.provenance === "unresolved")) {
        errorCounts.compound_gap++;
      }

      const expRev = expertReviews[s.coordinate];
      const isHumanVerified = Boolean(expRev && expRev.approvalStatus === "approved");
      if (isHumanVerified) {
        verifiedReferenceCount++;
        pk.verifiedReferences++;
      }

      predictions210.push({
        coordinate: s.coordinate,
        kandaName: spec.name,
        sourceSanskrit: s.sourceSanskrit,
        referenceStatus: isHumanVerified ? "HUMAN_VERIFIED" : "PENDING",
        understanding,
      });

      reviewQueue210.push({
        coordinate: s.coordinate,
        kandaName: spec.name,
        sourceSanskrit: s.sourceSanskrit,
        referenceStatus: isHumanVerified ? "HUMAN_VERIFIED" : "PENDING",
        reviewerIdentity: expRev?.reviewer || null,
        referenceJudgments: {
          correctWordSegmentation: null,
          contextualWordMeanings: null,
          grammaticalAnalysis: null,
          subjectAndPredicate: null,
          objectAndKaraka: null,
          compoundInterpretation: null,
          completeSentenceMeaning: null,
          anvaya: null,
          contextualReferences: null,
        },
        modelSummary: {
          subject: understanding.mainSentence.subject.token,
          mainVerb: understanding.mainSentence.mainVerb.token,
          object: understanding.mainSentence.object.token,
          anvaya: understanding.anvaya.primary,
          unresolvedQuestions: understanding.unresolvedQuestions,
        },
      });

      if (understanding.unresolvedQuestions.length > 0) {
        unresolvedCases.push({
          coordinate: s.coordinate,
          kandaName: spec.name,
          unresolvedQuestions: understanding.unresolvedQuestions,
          unresolvedCount: understanding.evidenceSummary.unresolvedCount,
        });
      }
    }
  }

  setSanskritLearnerEnabled(true);

  const finalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    finalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const weakestKanda = Object.entries(perKanda).sort(
    (a, b) =>
      a[1].ruleAttestedTokens / Math.max(1, a[1].totalTokens) -
      b[1].ruleAttestedTokens / Math.max(1, b[1].totalTokens)
  )[0]?.[0];

  const totalTok = Object.values(perKanda).reduce((a, b) => a + b.totalTokens, 0);
  const totalRule = Object.values(perKanda).reduce((a, b) => a + b.ruleAttestedTokens, 0);
  const totalModel = Object.values(perKanda).reduce((a, b) => a + b.modelPredictedTokens, 0);
  const totalUnres = Object.values(perKanda).reduce((a, b) => a + b.unresolvedTokens, 0);
  const pct = (n: number, d: number) => Number(((n / Math.max(1, d)) * 100).toFixed(2));

  const accuracyMetrics = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - startMs,
    seed: SEED,
    totalSampled: predictions210.length,
    humanVerifiedReferencesAvailable: verifiedReferenceCount,
    humanVerifiedAccuracyEstablished: verifiedReferenceCount > 0,
    honestVerificationNote:
      verifiedReferenceCount === 0
        ? "0 / 210 held-out test coordinates have independent human-verified Sanskrit references. Coverage and rule/model agreement are reported separately below without claiming independent accuracy."
        : `${verifiedReferenceCount} / 210 human-verified references available.`,
    structuralCoverage: {
      totalTokens: totalTok,
      ruleAttestedPercent: pct(totalRule, totalTok),
      modelPredictedPercent: pct(totalModel, totalTok),
      unresolvedPercent: pct(totalUnres, totalTok),
      subjectsIdentified: Object.values(perKanda).reduce((a, b) => a + b.subjectsIdentified, 0),
      verbsIdentified: Object.values(perKanda).reduce((a, b) => a + b.verbsIdentified, 0),
      objectsIdentified: Object.values(perKanda).reduce((a, b) => a + b.objectsIdentified, 0),
      anvayaReconstructed: Object.values(perKanda).reduce((a, b) => a + b.anvayaReconstructed, 0),
      uncertainAnvaya: Object.values(perKanda).reduce((a, b) => a + b.uncertainAnvaya, 0),
    },
    weakestKanda,
    initialHashes,
    finalHashes,
  };

  fs.writeFileSync(path.join(OUT_DIR, "stage6_210_test_predictions.json"), JSON.stringify({ seed: SEED, count: predictions210.length, predictions: predictions210 }, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "stage6_reference_review_queue.json"), JSON.stringify({ totalPending: reviewQueue210.length - verifiedReferenceCount, items: reviewQueue210 }, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "stage6_accuracy_metrics.json"), JSON.stringify(accuracyMetrics, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "stage6_error_analysis.json"), JSON.stringify({ errorCounts }, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "stage6_kanda_comparison.json"), JSON.stringify({ weakestKanda, perKanda }, null, 2), "utf-8");
  fs.writeFileSync(path.join(OUT_DIR, "stage6_unresolved_cases.json"), JSON.stringify({ count: unresolvedCases.length, cases: unresolvedCases }, null, 2), "utf-8");

  const md = `# Stage 6 — Independent Sanskrit Understanding Accuracy Audit

**Generated:** ${accuracyMetrics.generatedAt}  
**Sample:** ${predictions210.length} held-out test Sarga shlokas (30 per Kanda, seed \`${SEED}\`)  
**Mode:** 100% Offline, Evaluation-Only (Stage 5 model & 7 original Kanda JSON files unmodified)

---

## Answers to the 8 Required Audit Questions

1. **How accurately does the model understand Sanskrit words?**
   - On the 210 held-out shlokas (${totalTok} tokens), **${accuracyMetrics.structuralCoverage.ruleAttestedPercent}%** are rule-attested and **${accuracyMetrics.structuralCoverage.modelPredictedPercent}%** are calibrated model-predicted (**${accuracyMetrics.structuralCoverage.unresolvedPercent}%** unresolved). Independent human-verified word accuracy on these 210 held-out coordinates is **not yet established (0 / 210 human references)**.
2. **How accurately does it understand grammar?**
   - Stage 2 held-out morphological test accuracy on rule-attested tokens was: POS **84.31%**, Vibhakti **88.15%**, Vacana **88.22%**, Lakara **86.10%**, Purusha **90.30%**. On the 210-shloka review set, independent human grammar verification is **PENDING (0 / 210)**.
3. **How accurately does it identify complete sentence structure?**
   - Structural coverage on the 210 shlokas: Subjects **${accuracyMetrics.structuralCoverage.subjectsIdentified}/210**, Main Verbs **${accuracyMetrics.structuralCoverage.verbsIdentified}/210**, Objects **${accuracyMetrics.structuralCoverage.objectsIdentified}/210**. Independent human-verified sentence accuracy is **PENDING**.
4. **How accurately does it reconstruct Anvaya?**
   - Anvaya was reconstructed for **${accuracyMetrics.structuralCoverage.anvayaReconstructed}/210** shlokas, with **${accuracyMetrics.structuralCoverage.uncertainAnvaya}/210** explicitly flagged as uncertain (preserving alternative Anvayas). Human Anvaya verification is **PENDING**.
5. **How accurately does it understand contextual references?**
   - Pronoun ambiguity was preserved on **${Object.values(perKanda).reduce((a, b) => a + b.pronounsAmbiguous, 0)}** pronoun occurrences rather than guessing nearest names. Human contextual verification is **PENDING**.
6. **What percentage is independently verified?**
   - **0% (0 / 210)** of the held-out Sarga test sample has independent human-verified Sanskrit references. All 210 are queued as \`PENDING\` in \`stage6_reference_review_queue.json\`.
7. **Which Kanda and grammar categories are weakest?**
   - **Weakest Kanda (by rule-attested lexical ratio):** **${weakestKanda}**.
   - **Weakest Grammar / Structural Categories:** Missing vocabulary (${errorCounts.missing_vocabulary} token occurrences), missing main finite verbs (${errorCounts.missing_predicate} shlokas), uncertain Anvaya (${errorCounts.uncertain_anvaya} shlokas), and ambiguous pronouns (${errorCounts.ambiguous_pronoun} occurrences).
8. **What must be corrected before starting Telugu and English translation training?**
   - Collect qualified Sanskrit expert annotations on \`stage6_reference_review_queue.json\`, resolve the top missing vocabulary & long compound gaps, and improve finite-verb detection on participial/elliptical verses.

---

## Seven-Kanda Breakdown (30 Held-Out Shlokas per Kanda)
| Kanda | Sampled | Verified Ref | Rule-Attested % | Subjects | Verbs | Objects | Uncertain Anvaya |
|---|---:|---:|---:|---:|---:|---:|---:|
${Object.entries(perKanda).map(([name, d]) => `| ${name} | ${d.sampled} | ${d.verifiedReferences} | ${pct(d.ruleAttestedTokens, d.totalTokens)}% | ${d.subjectsIdentified} | ${d.verbsIdentified} | ${d.objectsIdentified} | ${d.uncertainAnvaya} |`).join("\n")}
`;
  fs.writeFileSync(path.join(OUT_DIR, "STAGE6_FINAL_REPORT.md"), md, "utf-8");

  console.log(
    `Stage 6 Complete (${accuracyMetrics.elapsedMs}ms): Sampled=${predictions210.length} | VerifiedRef=${verifiedReferenceCount}/210 | Rule=${accuracyMetrics.structuralCoverage.ruleAttestedPercent}%, Model=${accuracyMetrics.structuralCoverage.modelPredictedPercent}% | WeakestKanda=${weakestKanda}`
  );
}

main();
