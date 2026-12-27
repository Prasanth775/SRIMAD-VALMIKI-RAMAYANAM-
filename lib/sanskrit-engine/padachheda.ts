import { tokenizeSanskritShloka } from "../translation/local-sanskrit-nlp";
import { analyzeTokenCandidates, type TokenUnderstanding } from "./morphology-candidates";

export interface PadachhedaResult {
  originalSanskrit: string;
  clauseTexts: string[];
  rawTokens: string[];
  padachhedaTokens: string[];
  tokenAnalyses: TokenUnderstanding[];
  sandhiSplitCount: number;
  status: "complete" | "partial";
}

export function splitClauseTexts(sanskritText: string): string[] {
  const cleaned = (sanskritText || "")
    .replace(/॥[^॥]*॥/g, "।")
    .replace(/।।[^।]*।।/g, "।");
  return cleaned
    .split(/[।|॥]+/)
    .map((c) => c.replace(/[,.!?;:'"()\[\]\d०-९\-–—]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function generatePadachheda(sanskritText: string): PadachhedaResult {
  const clauseTexts = splitClauseTexts(sanskritText);
  const rawTokens = tokenizeSanskritShloka(sanskritText);
  const tokenAnalyses: TokenUnderstanding[] = [];
  const padachhedaTokens: string[] = [];
  let sandhiSplitCount = 0;

  for (const tok of rawTokens) {
    const analysis = analyzeTokenCandidates(tok);
    tokenAnalyses.push(analysis);
    const bestSandhi = analysis.sandhiCandidates[0];
    if (bestSandhi && bestSandhi.parts.length > 1) {
      padachhedaTokens.push(...bestSandhi.parts);
      sandhiSplitCount++;
    } else if (bestSandhi && bestSandhi.parts.length === 1) {
      padachhedaTokens.push(bestSandhi.parts[0]);
      sandhiSplitCount++;
    } else {
      padachhedaTokens.push(analysis.normalizedToken);
    }
  }

  const resolvedMorphCount = tokenAnalyses.filter(
    (t) => t.knownInLexicon || t.morphCandidates.length > 0
  ).length;
  const status: "complete" | "partial" =
    rawTokens.length > 0 && resolvedMorphCount === rawTokens.length ? "complete" : "partial";

  return {
    originalSanskrit: sanskritText,
    clauseTexts,
    rawTokens,
    padachhedaTokens,
    tokenAnalyses,
    sandhiSplitCount,
    status,
  };
}
