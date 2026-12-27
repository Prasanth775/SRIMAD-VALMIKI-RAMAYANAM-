import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getCoordinateSplit } from "../lib/offline-telugu-semantic-engine/expert-review-store";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeMorphology } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { setSanskritLearnerEnabled } from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";

const ROOT = process.cwd();
const MODEL_OUT = path.join(ROOT, "data", "sanskrit-model-master", "ultimate_final_sanskrit_model.json");
const REPORT_OUT = path.join(ROOT, "reports", "ultimate-final-mission", "ultimate_model_training_eval.json");

function main() {
  const startMs = Date.now();
  fs.mkdirSync(path.dirname(MODEL_OUT), { recursive: true });
  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });

  // Disable runtime learner while extracting pure rule-attested supervision labels
  setSanskritLearnerEnabled(false);
  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);

  const suffixCounts = new Map<string, Map<string, number>>();
  const transCounts = new Map<string, Map<string, number>>();
  let trainShlokas = 0;
  let valShlokas = 0;
  let testShlokas = 0;
  let trainTokens = 0;

  const testSamples: Array<{ tokens: Array<{ norm: string; goldTag: string }> }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const shlokas = shlokasByKanda.get(spec.kaanda) || [];
    for (const s of shlokas) {
      const split = getCoordinateSplit(s.coordinate);
      const raw = tokenizeSanskritShloka(s.sourceSanskrit);
      const tagged: Array<{ norm: string; goldTag: string }> = [];
      let prevTag = "<START>";

      for (const r of raw) {
        const m = analyzeMorphology(r.surface, r.normalized);
        const bm = m.bestMorph;
        if (!bm) continue;
        const tag = `${bm.pos}|v${bm.vibhakti || 0}|${bm.lakara || "none"}`;
        tagged.push({ norm: r.normalized, goldTag: tag });

        if (split === "train") {
          trainTokens++;
          for (const len of [2, 3, 4]) {
            if (r.normalized.length >= len + 1) {
              const suf = r.normalized.slice(-len);
              if (!suffixCounts.has(suf)) suffixCounts.set(suf, new Map());
              const mMap = suffixCounts.get(suf)!;
              mMap.set(tag, (mMap.get(tag) || 0) + 1);
            }
          }
          if (!transCounts.has(prevTag)) transCounts.set(prevTag, new Map());
          const tMap = transCounts.get(prevTag)!;
          tMap.set(tag, (tMap.get(tag) || 0) + 1);
        }
        prevTag = tag;
      }

      if (split === "train") trainShlokas++;
      else if (split === "validation") valShlokas++;
      else {
        testShlokas++;
        if (tagged.length > 0) testSamples.push({ tokens: tagged });
      }
    }
  }

  // Build smoothed suffix top-candidates and HMM transition log-probs
  const suffixTopCandidates: Record<string, Array<{ tag: string; prob: number; support: number }>> = {};
  for (const [suf, tagMap] of Array.from(suffixCounts.entries())) {
    const total = Array.from(tagMap.values()).reduce((a, b) => a + b, 0);
    if (total < 5) continue;
    const cands = Array.from(tagMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([tag, count]) => ({
        tag,
        prob: Number((count / total).toFixed(4)),
        support: count,
      }));
    suffixTopCandidates[suf] = cands;
  }

  const transitionLogProbs: Record<string, Record<string, number>> = {};
  for (const [prev, nextMap] of Array.from(transCounts.entries())) {
    const total = Array.from(nextMap.values()).reduce((a, b) => a + b, 0);
    transitionLogProbs[prev] = {};
    for (const [nextTag, count] of Array.from(nextMap.entries())) {
      transitionLogProbs[prev][nextTag] = Number(Math.log((count + 0.5) / (total + 10)).toFixed(4));
    }
  }

  // Evaluate on disjoint test split
  let testTotal = 0;
  let testCorrect = 0;
  let highConfTotal = 0;
  let highConfCorrect = 0;

  for (const sample of testSamples) {
    let prev = "<START>";
    for (const tok of sample.tokens) {
      const cands =
        (tok.norm.length >= 5 && suffixTopCandidates[tok.norm.slice(-4)]) ||
        (tok.norm.length >= 4 && suffixTopCandidates[tok.norm.slice(-3)]) ||
        suffixTopCandidates[tok.norm.slice(-2)];
      if (!cands || cands.length === 0) {
        prev = tok.goldTag;
        continue;
      }
      const transMap = transitionLogProbs[prev] || {};
      let best = cands[0];
      let bestScore = -Infinity;
      for (const c of cands) {
        const score = Math.log(Math.max(c.prob, 1e-4)) + 0.35 * (transMap[c.tag] ?? -4.5);
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }
      testTotal++;
      if (best.tag === tok.goldTag) testCorrect++;
      if (best.prob >= 0.85) {
        highConfTotal++;
        if (best.tag === tok.goldTag) highConfCorrect++;
      }
      prev = best.tag;
    }
  }

  setSanskritLearnerEnabled(true);

  const modelArtifact = {
    version: "ultimate-final-split-aware-v1",
    generatedAt: new Date().toISOString(),
    trainShlokas,
    trainTokens,
    suffixBuckets: Object.keys(suffixTopCandidates).length,
    suffixTopCandidates,
    transitionLogProbs,
  };
  fs.writeFileSync(MODEL_OUT, JSON.stringify(modelArtifact), "utf-8");

  const evalReport = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - startMs,
    splits: { trainShlokas, valShlokas, testShlokas },
    trainTokens,
    suffixBuckets: Object.keys(suffixTopCandidates).length,
    heldOutTestEvaluation: {
      evaluatedTokens: testTotal,
      overallAccuracyPercent: Number(((testCorrect / Math.max(1, testTotal)) * 100).toFixed(2)),
      highConfidenceTokens: highConfTotal,
      highConfidenceAccuracyPercent: Number(((highConfCorrect / Math.max(1, highConfTotal)) * 100).toFixed(2)),
    },
  };
  fs.writeFileSync(REPORT_OUT, JSON.stringify(evalReport, null, 2), "utf-8");

  console.log(
    `Split-Aware Sanskrit Model Trained (${evalReport.elapsedMs}ms): train=${trainShlokas}, test=${testShlokas} | HeldOut Token Acc=${evalReport.heldOutTestEvaluation.overallAccuracyPercent}% (${testCorrect}/${testTotal}) | HighConf(>=0.85) Acc=${evalReport.heldOutTestEvaluation.highConfidenceAccuracyPercent}% (${highConfCorrect}/${highConfTotal})`
  );
}

main();
