import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../offline-telugu-semantic-engine/tokenizer";

export interface ParallelPair {
  coordinate: string;
  kaanda: number;
  sanskrit: string;
  target: string;
  status: string;
}

export interface IBM1ModelArtifact {
  modelType: "IBM_MODEL_1";
  language: "en" | "te";
  iterations: number;
  trainingPairCount: number;
  heldOutPairCount: number;
  vocabSizeSanskrit: number;
  vocabSizeTarget: number;
  /** sanskritToken -> top aligned target tokens with EM probability */
  alignments: Record<string, Array<{ word: string; prob: number }>>;
}

export interface NgramLMArtifact {
  modelType: "BIGRAM_LM";
  language: "en" | "te";
  trainingSentenceCount: number;
  totalTokens: number;
  unigramLogProbs: Record<string, number>;
  bigramLogProbs: Record<string, number>;
}

const TATPARYA_FILES: Record<number, string> = {
  1: "1_bala-kanda.json",
  2: "2_ayodhya-kanda.json",
  3: "3_aranya-kanda.json",
  4: "4_kishkindha-kanda.json",
  5: "5_sundara-kanda.json",
  6: "6_yuddha-kanda.json",
  7: "7_uttara-kanda.json",
};

const EN_STOPWORDS = new Set(["the", "a", "an", "of", "and", "to", "in", "by", "with", "for", "on", "is", "was", "that", "who", "as", "from"]);

function tokenizeTarget(text: string, lang: "en" | "te"): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[.,;:!?"'()\[\]।॥]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];
  const toks = cleaned.split(" ").filter(Boolean);
  return lang === "en" ? toks.filter((t) => !EN_STOPWORDS.has(t)) : toks;
}

export function loadVerifiedParallelSplits(
  root: string,
  lang: "en" | "te"
): { train: ParallelPair[]; heldOut: ParallelPair[] } {
  const { shlokasByKanda } = loadAndValidateOriginalCorpus(root);
  const sanskritByCoord = new Map<string, string>();
  for (const list of Array.from(shlokasByKanda.values())) {
    for (const sh of list) sanskritByCoord.set(sh.coordinate, sh.sourceSanskrit);
  }

  const all: ParallelPair[] = [];
  for (const spec of KANDA_CORPUS_SPECS) {
    const p = path.join(root, "data", "shloka-tatparya", lang, TATPARYA_FILES[spec.kaanda]);
    if (!fs.existsSync(p)) continue;
    const json = JSON.parse(fs.readFileSync(p, "utf-8"));
    for (const [coord, rec] of Object.entries(json.records || {}) as Array<[string, any]>) {
      if (rec?.tatparya?.trim() && (rec.status === "VERIFIED" || rec.status === "NEEDS_REVIEW")) {
        const sa = rec.originalSanskrit || rec.sanskrit || rec.devanagari || rec.sourceSanskrit || sanskritByCoord.get(coord) || "";
        if (!sa) continue;
        all.push({
          coordinate: coord,
          kaanda: spec.kaanda,
          sanskrit: sa,
          target: rec.tatparya.trim(),
          status: rec.status,
        });
      }
    }
  }

  // Deterministic 70% train / 30% held-out split by index
  all.sort((a, b) => a.coordinate.localeCompare(b.coordinate));
  const train: ParallelPair[] = [];
  const heldOut: ParallelPair[] = [];
  for (let i = 0; i < all.length; i++) {
    if (i % 10 < 7) train.push(all[i]);
    else heldOut.push(all[i]);
  }
  return { train, heldOut };
}

export function trainIBMModel1(params: {
  trainPairs: ParallelPair[];
  heldOutCount: number;
  language: "en" | "te";
  iterations?: number;
}): IBM1ModelArtifact {
  const { trainPairs, heldOutCount, language, iterations = 5 } = params;

  const sentencePairs = trainPairs.map((p) => ({
    src: ["__NULL__", ...tokenizeSanskritShloka(p.sanskrit).map((t) => t.normalized)],
    trg: tokenizeTarget(p.target, language),
  })).filter((p) => p.src.length > 1 && p.trg.length > 0);

  const srcVocab = new Set<string>();
  const trgVocab = new Set<string>();
  for (const sp of sentencePairs) {
    for (const s of sp.src) srcVocab.add(s);
    for (const t of sp.trg) trgVocab.add(t);
  }

  const uniform = 1 / Math.max(1, trgVocab.size);
  let tProb = new Map<string, Map<string, number>>();
  for (const s of Array.from(srcVocab)) {
    tProb.set(s, new Map());
  }

  const getProb = (s: string, t: string) => tProb.get(s)?.get(t) ?? uniform;

  for (let iter = 0; iter < iterations; iter++) {
    const count = new Map<string, Map<string, number>>();
    const total = new Map<string, number>();

    for (const sp of sentencePairs) {
      for (const t of sp.trg) {
        let sTotal = 0;
        for (const s of sp.src) sTotal += getProb(s, t);
        if (sTotal <= 0) continue;

        for (const s of sp.src) {
          const delta = getProb(s, t) / sTotal;
          if (!count.has(s)) count.set(s, new Map());
          const m = count.get(s)!;
          m.set(t, (m.get(t) || 0) + delta);
          total.set(s, (total.get(s) || 0) + delta);
        }
      }
    }

    const nextProb = new Map<string, Map<string, number>>();
    for (const [s, m] of Array.from(count.entries())) {
      const denom = total.get(s) || 1;
      const nm = new Map<string, number>();
      for (const [t, c] of Array.from(m.entries())) {
        const p = c / denom;
        if (p >= 0.05) nm.set(t, p);
      }
      nextProb.set(s, nm);
    }
    tProb = nextProb;
  }

  const alignments: Record<string, Array<{ word: string; prob: number }>> = {};
  for (const [s, m] of Array.from(tProb.entries())) {
    if (s === "__NULL__") continue;
    const top = Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([word, prob]) => ({ word, prob: Number(prob.toFixed(4)) }));
    if (top.length > 0) alignments[s] = top;
  }

  return {
    modelType: "IBM_MODEL_1",
    language,
    iterations,
    trainingPairCount: sentencePairs.length,
    heldOutPairCount: heldOutCount,
    vocabSizeSanskrit: srcVocab.size,
    vocabSizeTarget: trgVocab.size,
    alignments,
  };
}

export function trainBigramLM(trainPairs: ParallelPair[], language: "en" | "te"): NgramLMArtifact {
  const unigramCounts = new Map<string, number>();
  const bigramCounts = new Map<string, number>();
  let totalTokens = 0;

  for (const p of trainPairs) {
    const toks = ["<s>", ...tokenizeTarget(p.target, language), "</s>"];
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      unigramCounts.set(w, (unigramCounts.get(w) || 0) + 1);
      totalTokens += 1;
      if (i > 0) {
        const bg = `${toks[i - 1]} ${w}`;
        bigramCounts.set(bg, (bigramCounts.get(bg) || 0) + 1);
      }
    }
  }

  const unigramLogProbs: Record<string, number> = {};
  for (const [w, c] of Array.from(unigramCounts.entries())) {
    unigramLogProbs[w] = Number(Math.log((c + 1) / (totalTokens + unigramCounts.size)).toFixed(4));
  }

  const bigramLogProbs: Record<string, number> = {};
  for (const [bg, c] of Array.from(bigramCounts.entries())) {
    const prev = bg.split(" ")[0];
    const prevC = unigramCounts.get(prev) || 1;
    bigramLogProbs[bg] = Number(Math.log((c + 0.5) / (prevC + 0.5 * unigramCounts.size)).toFixed(4));
  }

  return {
    modelType: "BIGRAM_LM",
    language,
    trainingSentenceCount: trainPairs.length,
    totalTokens,
    unigramLogProbs,
    bigramLogProbs,
  };
}

export function scoreTextWithLM(text: string, lm: NgramLMArtifact, language: "en" | "te"): number {
  const toks = ["<s>", ...tokenizeTarget(text, language), "</s>"];
  if (toks.length <= 2) return -100;
  let score = 0;
  for (let i = 1; i < toks.length; i++) {
    const bg = `${toks[i - 1]} ${toks[i]}`;
    score += lm.bigramLogProbs[bg] ?? lm.unigramLogProbs[toks[i]] ?? -9.5;
  }
  return Number((score / (toks.length - 1)).toFixed(4));
}
