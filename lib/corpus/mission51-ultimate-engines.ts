import {
  analyzeEnglishLayer1,
  FEMALE_CHARACTERS,
  runEngine1EnglishSemantic,
  runEngine2SanskritGrammar,
  runEngine3Narrative,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
  sanskritTokenSimilarity,
  type Engine1Output,
  type Engine2Output,
  type Engine3Output,
  type Layer1EnglishAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
} from "./mission50-eight-engines";
import { areCharactersRelated, englishTokenJaccard, polishTeluguNaturalness } from "./mission48-hybrid-translator";

export type MissingKnowledgeType =
  | "MISSING_CHARACTER_IDENTITY"
  | "MISSING_VERB_OR_ACTION"
  | "MISSING_INCIDENT_CONTEXT"
  | "MISSING_ENGLISH_TELUGU_ALIGNMENT"
  | "SHORT_OR_COLOPHON_ONLY"
  | "INSUFFICIENT_LOCAL_EVIDENCE";

// ENGINE 7 (M51) — Cross-Kanda Intelligence
export function runEngine7CrossKandaSearch(
  kanda: number,
  e1: Engine1Output,
  e3: Engine3Output,
  semanticPool: Array<{
    coordinate: string;
    kanda: number;
    te: string;
    matchType: string;
    verified: boolean;
    l1: Layer1EnglishAnalysis;
  }>,
  tokenToPool: Map<string, number[]>
): {
  coordinate: string;
  te: string;
  sim: number;
  matchCategory: "THEMATIC" | "PARTIAL";
  sourceVerified: boolean;
  reason: string;
} | null {
  const hits = new Map<number, number>();
  for (const t of e1.contentTokens) {
    for (const idx of tokenToPool.get(t) || []) {
      hits.set(idx, (hits.get(idx) || 0) + 1);
    }
  }
  let bestSim = 0;
  let bestShared = 0;
  let bestCand: (typeof semanticPool)[number] | null = null;
  for (const [idx, sh] of Array.from(hits.entries())) {
    if (sh < 2) continue;
    const cand = semanticPool[idx];
    if (cand.kanda === kanda) continue;
    if (cand.l1.hasNegation !== e1.hasNegation) continue;
    const charOk =
      e3.resolvedCharacters.length > 0 &&
      cand.l1.characters.length > 0 &&
      e3.resolvedCharacters.some((c) => cand.l1.characters.includes(c));
    if (!charOk) continue;
    const sim = englishTokenJaccard(e1.paraphraseKey, cand.l1.paraphraseKey);
    if (sim > bestSim) {
      bestSim = sim;
      bestShared = sh;
      bestCand = cand;
    }
  }
  if (!bestCand || bestSim < 0.26) return null;
  return {
    coordinate: bestCand.coordinate,
    te: bestCand.te,
    sim: bestSim,
    matchCategory: bestSim >= 0.34 && bestShared >= 3 ? "PARTIAL" : "THEMATIC",
    sourceVerified: bestCand.verified,
    reason: `Cross-Kanda K${bestCand.kanda} equivalent (sim=${bestSim.toFixed(3)}, shared=${bestShared}) at ${bestCand.coordinate}`,
  };
}

// ENGINE 9 — Missing Knowledge Discovery Engine
export function runEngine9MissingKnowledgeDiscovery(
  e1: Engine1Output,
  e3: Engine3Output,
  hasSargaContext: boolean
): MissingKnowledgeType {
  if (e1.contentTokens.length <= 2) return "SHORT_OR_COLOPHON_ONLY";
  if (e3.resolvedCharacters.length === 0) return "MISSING_CHARACTER_IDENTITY";
  if (e1.actions.length === 0) return "MISSING_VERB_OR_ACTION";
  if (!hasSargaContext) return "MISSING_INCIDENT_CONTEXT";
  return "INSUFFICIENT_LOCAL_EVIDENCE";
}

// ENGINE 10 — Adaptive Candidate Generation (Sarga-wide + Adjacent Sarga ±1 Continuity)
export function runEngine10AdjacentSargaContinuity(
  kanda: number,
  sarga: number,
  shloka: number,
  e1: Engine1Output,
  e3: Engine3Output,
  bySargaRecords: Map<string, Array<{ shloka: number; rec: { coordinate: string; teluguMeaning: string }; l1: Layer1EnglishAnalysis }>>
): {
  coordinate: string;
  te: string;
  sim: number;
  reason: string;
} | null {
  // Check full current Sarga first (beyond ±20) if character & topic overlap
  const curList = bySargaRecords.get(`${kanda}.${sarga}`) || [];
  let best: { coordinate: string; te: string; sim: number; reason: string } | null = null;
  for (const cand of curList) {
    if (cand.l1.hasNegation !== e1.hasNegation) continue;
    const charOverlap = e3.resolvedCharacters.some((c) => cand.l1.characters.includes(c));
    const shared = e1.contentTokens.filter((t) => cand.l1.contentTokens.includes(t)).length;
    const sim = englishTokenJaccard(e1.paraphraseKey, cand.l1.paraphraseKey);
    if ((charOverlap && shared >= 1) || shared >= 3) {
      if (!best || sim > best.sim) {
        best = {
          coordinate: cand.rec.coordinate,
          te: cand.rec.teluguMeaning,
          sim: Math.max(0.22, sim),
          reason: `Same-Sarga extended continuity (${cand.rec.coordinate}, shared=${shared})`,
        };
      }
    }
  }
  if (best) return best;

  // Adjacent Sarga ±1 boundary continuity
  for (const offset of [-1, 1]) {
    const adjList = bySargaRecords.get(`${kanda}.${sarga + offset}`) || [];
    for (const cand of adjList) {
      if (cand.l1.hasNegation !== e1.hasNegation) continue;
      const charOverlap = e3.resolvedCharacters.some((c) => cand.l1.characters.includes(c));
      if (!charOverlap) continue;
      const shared = e1.contentTokens.filter((t) => cand.l1.contentTokens.includes(t)).length;
      const sim = englishTokenJaccard(e1.paraphraseKey, cand.l1.paraphraseKey);
      if (shared >= 2 || sim >= 0.22) {
        return {
          coordinate: cand.rec.coordinate,
          te: cand.rec.teluguMeaning,
          sim: Math.max(0.22, sim),
          reason: `Adjacent-Sarga ${kanda}.${sarga + offset} narrative continuity (${cand.rec.coordinate}, shared=${shared})`,
        };
      }
    }
  }
  return null;
}

export {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  polishTeluguNaturalness,
  runEngine1EnglishSemantic,
  runEngine2SanskritGrammar,
  runEngine3Narrative,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
  sanskritTokenSimilarity,
  type Engine1Output,
  type Engine2Output,
  type Engine3Output,
  type Layer1EnglishAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
};
