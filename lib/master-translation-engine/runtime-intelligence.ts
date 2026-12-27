import fs from "node:fs";
import path from "node:path";
import type { IBM1ModelArtifact, NgramLMArtifact } from "./trainer";
import { scoreTextWithLM } from "./trainer";

let cachedIbm1En: IBM1ModelArtifact | null | undefined;
let cachedIbm1Te: IBM1ModelArtifact | null | undefined;
let cachedLmEn: NgramLMArtifact | null | undefined;
let cachedLmTe: NgramLMArtifact | null | undefined;

function loadJsonArtifact<T>(filename: string): T | null {
  try {
    const p = path.join(process.cwd(), "data", "tatparya-model", filename);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, "utf-8")) as T;
  } catch {
    return null;
  }
}

export function getLoadedIBM1(lang: "en" | "te"): IBM1ModelArtifact | null {
  if (lang === "en") {
    if (cachedIbm1En === undefined) cachedIbm1En = loadJsonArtifact<IBM1ModelArtifact>("master_ibm1_en.json");
    return cachedIbm1En;
  }
  if (cachedIbm1Te === undefined) cachedIbm1Te = loadJsonArtifact<IBM1ModelArtifact>("master_ibm1_te.json");
  return cachedIbm1Te;
}

export function getLoadedBigramLM(lang: "en" | "te"): NgramLMArtifact | null {
  if (lang === "en") {
    if (cachedLmEn === undefined) cachedLmEn = loadJsonArtifact<NgramLMArtifact>("master_lm_en.json");
    return cachedLmEn;
  }
  if (cachedLmTe === undefined) cachedLmTe = loadJsonArtifact<NgramLMArtifact>("master_lm_te.json");
  return cachedLmTe;
}

const IBM1_STOPWORDS = new Set([
  "the", "and", "or", "with", "from", "into", "that", "this", "who", "was", "were",
  "మరియు", "అని", "ఒక", "ఈ", "ఆ", "లో", "కు", "ను",
]);

/**
 * Queries the trained IBM Model 1 lexical alignment table for high-confidence
 * statistical word alignments (prob >= 0.45) when rule-based lexicons miss a token.
 */
export function lookupIBM1Alignment(
  normalizedToken: string,
  lang: "en" | "te"
): { word: string; prob: number } | null {
  const model = getLoadedIBM1(lang);
  if (!model || !model.alignments) return null;
  const hits = model.alignments[normalizedToken];
  if (!hits || hits.length === 0) return null;
  const top = hits[0];
  if (!top || top.prob < 0.45 || top.word.length < 3 || IBM1_STOPWORDS.has(top.word.toLowerCase())) {
    return null;
  }
  return top;
}

export interface RankedCandidate {
  text: string;
  structuralScore: number;
  lmScore: number;
  totalScore: number;
}

/**
 * Reranks valid grammatical candidates using structural completeness + trained Bigram LM fluency.
 */
export function rerankCandidatesWithLM(
  candidates: Array<{ text: string; structuralScore: number }>,
  lang: "en" | "te"
): RankedCandidate | null {
  if (candidates.length === 0) return null;
  const lm = getLoadedBigramLM(lang);
  const scored: RankedCandidate[] = candidates.map((c) => {
    const lmScore = lm ? scoreTextWithLM(c.text, lm, lang) : -5.0;
    // Normalize LM score (~[-10, -2]) into [0, 1] bonus
    const lmBonus = Math.max(0, Math.min(1, (lmScore + 10) / 8));
    const totalScore = Number((0.75 * c.structuralScore + 0.25 * lmBonus).toFixed(4));
    return { text: c.text, structuralScore: c.structuralScore, lmScore, totalScore };
  });
  scored.sort((a, b) => b.totalScore - a.totalScore);
  return scored[0];
}
