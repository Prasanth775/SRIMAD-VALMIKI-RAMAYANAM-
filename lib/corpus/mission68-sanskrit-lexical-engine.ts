import {
  analyzeSanskritDeep56,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { normalizeSanskritSandhiAware } from "../../scripts/mission32-meaning-intelligence";

export interface SanskritLexicalResult {
  normalizedTokens: string[];
  knownVocab: Array<{ token: string; telugu: string }>;
  unknownTokens: string[];
  dhatusFound: string[];
  compoundAmbiguities: string[];
  lexicalCoverage: number;
}

export function runEngine1SanskritLexical(
  rawSanskrit: string,
  registry: UnifiedKnowledgeRegistry
): SanskritLexicalResult {
  const sk = (rawSanskrit || "").trim();
  const skDeep = analyzeSanskritDeep56(sk, registry);
  const norm = normalizeSanskritSandhiAware(sk);
  const tokens = norm.split(/\s+/).filter((t) => /[\u0900-\u097F]/.test(t));

  const knownVocab: Array<{ token: string; telugu: string }> = [];
  const unknownTokens: string[] = [];
  const compoundAmbiguities: string[] = [];

  for (const tok of skDeep.skTeMatched) {
    const te = registry.skTeVocab.get(tok);
    if (te) knownVocab.push({ token: tok, telugu: te });
  }

  const matchedSet = new Set(skDeep.skTeMatched);
  for (const t of tokens) {
    if (!matchedSet.has(t)) {
      unknownTokens.push(t);
      if (t.length >= 10) {
        compoundAmbiguities.push(t);
      }
    }
  }

  const lexicalCoverage =
    tokens.length > 0 ? Number((knownVocab.length / tokens.length).toFixed(3)) : 0;

  return {
    normalizedTokens: tokens,
    knownVocab,
    unknownTokens,
    dhatusFound: skDeep.dhatusFound,
    compoundAmbiguities,
    lexicalCoverage,
  };
}
