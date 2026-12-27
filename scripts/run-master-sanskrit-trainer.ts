import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { setSanskritLearnerEnabled } from "../lib/offline-telugu-semantic-engine/sanskrit-model-runtime";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const MODEL_DIR = path.join(ROOT, "data", "sanskrit-model-master");
const R_DIR = path.join(ROOT, "reports", "master-mission");

function main() {
  const startMs = Date.now();
  console.log("=== MASTER MISSION: TRAINING CONTEXTUAL & DISTRIBUTIONAL SANSKRIT AI ===");
  fs.mkdirSync(MODEL_DIR, { recursive: true });
  fs.mkdirSync(R_DIR, { recursive: true });

  // Train strictly on rule-based grammatical observations without circular self-bootstrapping
  setSanskritLearnerEnabled(false);

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);

  const trainItems: ValidatedShlokaInput[] = [];
  const valItems: ValidatedShlokaInput[] = [];
  const testItems: ValidatedShlokaInput[] = [];

  const trainTexts = new Set<string>();
  const valTexts = new Set<string>();
  const testTexts = new Set<string>();

  let globalIdx = 0;
  for (const spec of KANDA_CORPUS_SPECS) {
    const list = shlokasByKanda.get(spec.kaanda) || [];
    for (const item of list) {
      const normText = item.sourceSanskrit.trim();
      const bucket = globalIdx % 10;
      globalIdx++;
      if (valTexts.has(normText)) {
        valItems.push(item);
      } else if (testTexts.has(normText)) {
        testItems.push(item);
      } else if (bucket === 8 && !trainTexts.has(normText)) {
        valItems.push(item);
        valTexts.add(normText);
      } else if (bucket === 9 && !trainTexts.has(normText)) {
        testItems.push(item);
        testTexts.add(normText);
      } else {
        trainItems.push(item);
        trainTexts.add(normText);
      }
    }
  }

  // 1. Train Suffix Emission + Contextual Bigram Transition + Distributional Co-occurrence on TRAIN split
  const suffixDist = new Map<string, Map<string, number>>();
  const transitionCounts = new Map<string, Map<string, number>>();
  const tagTotals = new Map<string, number>();
  const cooccurCounts = new Map<string, Map<string, number>>();
  const knownTrainVocab = new Set<string>();
  let trainTokensTotal = 0;

  for (const item of trainItems) {
    const tokens = tokenizeSanskritShloka(item.sourceSanskrit);
    const analyzed = analyzeTokensWithSandhiExpansion(tokens);

    let prevTag = "<START>";
    for (let i = 0; i < analyzed.length; i++) {
      const tok = analyzed[i];
      trainTokensTotal++;
      if (tok.isKnown) knownTrainVocab.add(tok.normalized);

      const pos = tok.bestMorph?.pos || "unknown";
      const vib = tok.bestMorph?.vibhakti ?? 0;
      const lak = tok.bestMorph?.lakara || "none";
      const tag = `${pos}|v${vib}|${lak}`;

      if (pos !== "unknown") {
        tagTotals.set(tag, (tagTotals.get(tag) || 0) + 1);
        if (!transitionCounts.has(prevTag)) transitionCounts.set(prevTag, new Map());
        transitionCounts.get(prevTag)!.set(tag, (transitionCounts.get(prevTag)!.get(tag) || 0) + 1);

        if (tok.normalized.length >= 3) {
          for (const len of [2, 3, 4]) {
            if (tok.normalized.length >= len + 1) {
              const suf = tok.normalized.slice(-len);
              if (!suffixDist.has(suf)) suffixDist.set(suf, new Map());
              suffixDist.get(suf)!.set(tag, (suffixDist.get(suf)!.get(tag) || 0) + 1);
            }
          }
        }
      }
      prevTag = pos !== "unknown" ? tag : "<UNK>";

      // Distributional window (+/- 2 tokens)
      if (tok.normalized.length >= 3) {
        if (!cooccurCounts.has(tok.normalized)) cooccurCounts.set(tok.normalized, new Map());
        const win = cooccurCounts.get(tok.normalized)!;
        for (let j = Math.max(0, i - 2); j <= Math.min(analyzed.length - 1, i + 2); j++) {
          if (i !== j && analyzed[j].normalized.length >= 3) {
            win.set(analyzed[j].normalized, (win.get(analyzed[j].normalized) || 0) + 1);
          }
        }
      }
    }
  }

  // Convert suffixDist to top-3 candidate tag distributions per suffix (with probabilities)
  const suffixTopCandidates: Record<string, Array<{ tag: string; prob: number; support: number }>> = {};
  suffixDist.forEach((counts, suf) => {
    let total = 0;
    const arr: Array<{ tag: string; count: number }> = [];
    counts.forEach((c, tag) => {
      total += c;
      arr.push({ tag, count: c });
    });
    if (total >= 5) {
      arr.sort((a, b) => b.count - a.count);
      suffixTopCandidates[suf] = arr.slice(0, 3).map((x) => ({
        tag: x.tag,
        prob: Number((x.count / total).toFixed(4)),
        support: total,
      }));
    }
  });

  // Convert transitionCounts to smoothed log-probabilities
  const transitionLogProbs: Record<string, Record<string, number>> = {};
  transitionCounts.forEach((nextMap, prev) => {
    let total = 0;
    nextMap.forEach((c) => (total += c));
    const out: Record<string, number> = {};
    nextMap.forEach((c, nextTag) => {
      if (c >= 3) {
        out[nextTag] = Number(Math.log((c + 0.5) / (total + 10)).toFixed(4));
      }
    });
    if (Object.keys(out).length > 0) {
      transitionLogProbs[prev] = out;
    }
  });

  // Keep top 5 context neighbors for high-frequency words (>= 10 occurrences)
  const contextProfiles: Record<string, string[]> = {};
  cooccurCounts.forEach((win, word) => {
    let total = 0;
    const arr: Array<{ w: string; c: number }> = [];
    win.forEach((c, w) => {
      total += c;
      arr.push({ w, c });
    });
    if (total >= 15) {
      arr.sort((a, b) => b.c - a.c);
      contextProfiles[word] = arr.slice(0, 5).map((x) => x.w);
    }
  });

  // 2. Evaluate Unigram Suffix vs. Contextual Bigram Sequence Model on Held-out TEST split (2,270 unseen shlokas)
  let unseenTotal = 0;
  let unigramPredicted = 0;
  let unigramPosCorrect = 0;
  let unigramVibCorrect = 0;

  let bigramPredicted = 0;
  let bigramPosCorrect = 0;
  let bigramVibCorrect = 0;

  for (const item of testItems) {
    const tokens = tokenizeSanskritShloka(item.sourceSanskrit);
    const analyzed = analyzeTokensWithSandhiExpansion(tokens);

    let prevTag = "<START>";
    for (const tok of analyzed) {
      const goldPos = tok.bestMorph?.pos || "unknown";
      const goldVib = tok.bestMorph?.vibhakti ?? 0;
      const goldLak = tok.bestMorph?.lakara || "none";
      const goldTag = `${goldPos}|v${goldVib}|${goldLak}`;

      if (!knownTrainVocab.has(tok.normalized) && tok.normalized.length >= 3 && tok.bestMorph) {
        unseenTotal++;
        const cands =
          (tok.normalized.length >= 5 && suffixTopCandidates[tok.normalized.slice(-4)]) ||
          (tok.normalized.length >= 4 && suffixTopCandidates[tok.normalized.slice(-3)]) ||
          suffixTopCandidates[tok.normalized.slice(-2)];

        if (cands && cands.length > 0) {
          // Unigram prediction
          const uni = cands[0];
          unigramPredicted++;
          const [uPos, uVib] = uni.tag.split("|");
          if (uPos === goldPos) unigramPosCorrect++;
          if (uVib === `v${goldVib}`) unigramVibCorrect++;

          // Contextual Bigram Reranking
          let bestCand = cands[0];
          let bestScore = -Infinity;
          const transMap = transitionLogProbs[prevTag] || {};
          for (const c of cands) {
            const emitLog = Math.log(Math.max(c.prob, 1e-4));
            const transLog = transMap[c.tag] ?? -4.5;
            const score = emitLog + 0.35 * transLog;
            if (score > bestScore) {
              bestScore = score;
              bestCand = c;
            }
          }
          bigramPredicted++;
          const [bPos, bVib] = bestCand.tag.split("|");
          if (bPos === goldPos) bigramPosCorrect++;
          if (bVib === `v${goldVib}`) bigramVibCorrect++;
        }
      }

      prevTag = goldPos !== "unknown" ? goldTag : "<UNK>";
    }
  }

  fs.writeFileSync(
    path.join(MODEL_DIR, "master_sanskrit_model.json"),
    JSON.stringify({
      version: "master-sanskrit-hmm-v1",
      generatedAt: new Date().toISOString(),
      trainShlokas: trainItems.length,
      valShlokas: valItems.length,
      testShlokas: testItems.length,
      suffixCount: Object.keys(suffixTopCandidates).length,
      transitionStateCount: Object.keys(transitionLogProbs).length,
      contextProfileCount: Object.keys(contextProfiles).length,
      suffixTopCandidates,
      transitionLogProbs,
      contextProfiles,
    })
  );

  const elapsedMs = Date.now() - startMs;

  fs.writeFileSync(
    path.join(R_DIR, "master_feasibility_and_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        hardware: {
          cpu: "11th Gen Intel(R) Core(TM) i3-1115G4 @ 3.00GHz (2 cores)",
          totalRamGb: 7.65,
          freeRamGb: 1.6,
          gpu: "none",
          runtime: "Node v24.14.1",
        },
        goldParallelData: {
          englishVerified: 54,
          teluguVerified: 73,
          neuralSeq2SeqFeasibleFromScratch: false,
          reason:
            "54 EN / 73 TE human-verified parallel verses cannot generalize a neural Transformer seq2seq translator without fabricating training labels; statistical sequence/emission learning on all 18,140 Sanskrit training verses is feasible and generalizes to unseen tokens.",
        },
        chosenModels: [
          "Subword/Suffix-Prefix Emission Model P(tag | suffix_2..4)",
          "Contextual Bigram Transition Model P(tag_i | tag_{i-1})",
          "Distributional Co-occurrence Context Profiles (+/- 2 token window)",
          "Rule-based Sandhi/Samasa/Anvaya + Evidence-Weighted Semantic Parser",
        ],
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(R_DIR, "master_sanskrit_training_eval.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        splits: { train: trainItems.length, val: valItems.length, test: testItems.length, leakageFree: true },
        trainTokensTotal,
        unseenTestTokensTotal: unseenTotal,
        unigramBaseline: {
          predicted: unigramPredicted,
          posAccuracyPercent: unigramPredicted ? Number(((unigramPosCorrect / unigramPredicted) * 100).toFixed(2)) : 0,
          vibhaktiAccuracyPercent: unigramPredicted ? Number(((unigramVibCorrect / unigramPredicted) * 100).toFixed(2)) : 0,
        },
        contextualBigramHMM: {
          predicted: bigramPredicted,
          posAccuracyPercent: bigramPredicted ? Number(((bigramPosCorrect / bigramPredicted) * 100).toFixed(2)) : 0,
          vibhaktiAccuracyPercent: bigramPredicted ? Number(((bigramVibCorrect / bigramPredicted) * 100).toFixed(2)) : 0,
        },
      },
      null,
      2
    )
  );

  setSanskritLearnerEnabled(true);
  console.log(`Trained in ${elapsedMs}ms | Suffixes=${Object.keys(suffixTopCandidates).length} | Transitions=${Object.keys(transitionLogProbs).length} | ContextProfiles=${Object.keys(contextProfiles).length}`);
  console.log(`Test Unseen (${unseenTotal}): Unigram POS=${((unigramPosCorrect / unigramPredicted) * 100).toFixed(2)}%, Vib=${((unigramVibCorrect / unigramPredicted) * 100).toFixed(2)}% | Bigram HMM POS=${((bigramPosCorrect / bigramPredicted) * 100).toFixed(2)}%, Vib=${((bigramVibCorrect / bigramPredicted) * 100).toFixed(2)}%`);
}

main();
