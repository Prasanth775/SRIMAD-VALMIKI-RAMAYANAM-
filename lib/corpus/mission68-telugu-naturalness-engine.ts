import { polishTeluguNaturalness } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";

export interface TeluguNaturalnessResult {
  refinedTelugu: string;
  wordCount: number;
  hasEnglishLeak: boolean;
  hasRepetition: boolean;
  naturalnessScore: number; // heuristic estimate
}

export function runEngine11TeluguNaturalness(rawTelugu: string): TeluguNaturalnessResult {
  const sents = (rawTelugu || "")
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const refinedTelugu = polishTeluguNaturalness(sents);
  const finalSents = refinedTelugu.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const uniqueSents = new Set(finalSents.map((s) => s.replace(/[\s.।!?]+/g, "")));

  const hasEnglishLeak = /[a-zA-Z]{5,}/.test(refinedTelugu);
  const hasRepetition = finalSents.length > 1 && uniqueSents.size < finalSents.length;
  const hasTelugu = /[\u0C00-\u0C7F]/.test(refinedTelugu);
  const naturalnessScore = !hasTelugu ? 0 : hasEnglishLeak || hasRepetition ? 0.68 : 0.94;

  return {
    refinedTelugu,
    wordCount: countTeluguWords(refinedTelugu),
    hasEnglishLeak,
    hasRepetition,
    naturalnessScore,
  };
}
