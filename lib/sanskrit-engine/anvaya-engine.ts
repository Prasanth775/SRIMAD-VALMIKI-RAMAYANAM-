import type { PadachhedaResult } from "./padachheda";
import type { MorphCandidate, TokenUnderstanding } from "./morphology-candidates";

export interface AnvayaStructure {
  subjects: string[];
  objects: string[];
  verbs: string[];
  modifiers: string[];
  negations: string[];
  orderedSurfaceTokens: string[];
  clauseCount: number;
  status: "complete" | "partial" | "insufficient";
}

/**
 * Context-aware morphological candidate ranker:
 * - Prefers karma (2nd case) for -म् when a transitive verb exists in the clause.
 * - Allows participles (-तः/-ता/-तम्) to serve as predicate when no finite verb is present.
 * - Preserves all candidates on TokenUnderstanding without mutating uncertainty.
 */
export function selectRankedCandidate(
  tok: TokenUnderstanding,
  hasFiniteVerbInVerse: boolean
): MorphCandidate | undefined {
  if (tok.morphCandidates.length === 0) return undefined;
  const scored = tok.morphCandidates.map((c) => {
    let score = c.confidence;
    if (c.karaka === "karma" && hasFiniteVerbInVerse) score += 0.12;
    if (c.pos === "participle" && !hasFiniteVerbInVerse && c.karaka === "karta") score += 0.08;
    if (c.pos === "verb") score += 0.06;
    return { candidate: c, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].candidate;
}

export function analyzeAnvayaStructure(padachheda: PadachhedaResult): AnvayaStructure {
  const subjects: string[] = [];
  const objects: string[] = [];
  const verbs: string[] = [];
  const modifiers: string[] = [];
  const negations: string[] = [];

  const hasFiniteVerbInVerse = padachheda.tokenAnalyses.some(
    (t) => t.morphCandidates.some((c) => c.pos === "verb" || c.karaka === "kriya")
  );

  const vocatives: TokenUnderstanding[] = [];
  const subjTokens: TokenUnderstanding[] = [];
  const modTokens: TokenUnderstanding[] = [];
  const objTokens: TokenUnderstanding[] = [];
  const negTokens: TokenUnderstanding[] = [];
  const verbTokens: TokenUnderstanding[] = [];
  const otherTokens: TokenUnderstanding[] = [];

  for (const tok of padachheda.tokenAnalyses) {
    if (tok.isNegation) {
      negations.push(tok.normalizedToken);
      negTokens.push(tok);
      continue;
    }

    const primary = selectRankedCandidate(tok, hasFiniteVerbInVerse);
    if (!primary) {
      otherTokens.push(tok);
      continue;
    }

    if (
      primary.pos === "verb" ||
      primary.karaka === "kriya" ||
      (!hasFiniteVerbInVerse && primary.pos === "participle" && primary.vibhakti?.includes("kta"))
    ) {
      verbs.push(tok.normalizedToken);
      verbTokens.push(tok);
    } else if (primary.karaka === "karma") {
      objects.push(tok.normalizedToken);
      objTokens.push(tok);
    } else if (primary.karaka === "sambodhana") {
      vocatives.push(tok);
    } else if (
      primary.karaka === "sambandha" ||
      primary.karaka === "adhikarana" ||
      primary.karaka === "karana" ||
      primary.karaka === "apadana" ||
      primary.karaka === "sampradana" ||
      primary.karaka === "purvakala_kriya" ||
      primary.karaka === "prayojana" ||
      primary.pos === "indeclinable"
    ) {
      modifiers.push(tok.normalizedToken);
      modTokens.push(tok);
    } else {
      subjects.push(tok.normalizedToken);
      subjTokens.push(tok);
    }
  }

  const orderedSurfaceTokens = [
    ...vocatives,
    ...subjTokens,
    ...modTokens,
    ...objTokens,
    ...negTokens,
    ...otherTokens,
    ...verbTokens,
  ].map((t) => t.normalizedToken);

  const knownCount = padachheda.tokenAnalyses.filter((t) => t.knownInLexicon).length;
  const total = padachheda.tokenAnalyses.length;
  const hasCore = subjects.length > 0 && verbs.length > 0;
  const status: AnvayaStructure["status"] =
    total > 0 && hasCore && knownCount === total
      ? "complete"
      : total > 0 && (hasCore || knownCount > 0 || verbs.length > 0)
        ? "partial"
        : "insufficient";

  return {
    subjects,
    objects,
    verbs,
    modifiers,
    negations,
    orderedSurfaceTokens,
    clauseCount: padachheda.clauseTexts.length,
    status,
  };
}
