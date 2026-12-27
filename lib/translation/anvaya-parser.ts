import type { MorphemeAnalysis } from "./sanskrit-morphology";

export interface AnvayaClause {
  orderedTokens: MorphemeAnalysis[];
  hasSubjectOrNominal: boolean;
  hasPredicateOrVerb: boolean;
  hasNegation: boolean;
  unresolvedTokens: string[];
  structuralConfidence: number;
}

export interface MultiClauseAnvaya {
  clauses: AnvayaClause[];
  orderedTokens: MorphemeAnalysis[];
  hasSubjectOrNominal: boolean;
  hasPredicateOrVerb: boolean;
  hasNegation: boolean;
  unresolvedTokens: string[];
  structuralConfidence: number;
}

/**
 * Splits a normalized Sanskrit shloka into clause-level Devanagari token groups
 * using danda/double-danda boundaries.
 */
export function splitShlokaIntoClauseTexts(sanskritText: string): string[] {
  const cleaned = (sanskritText || "")
    .replace(/॥[^॥]*॥/g, "।")
    .replace(/।।[^।]*।।/g, "।");
  const raw = cleaned
    .split(/[।|॥]+/)
    .map((c) => c.replace(/[,.!?;:'"()\[\]\d०-९\-–—]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return raw.length > 0 ? raw : [];
}

/**
 * Reconstructs canonical Sanskrit Anvaya (prose dependency order) from analyzed morphemes:
 * Sambodhana (vocative) -> Karta (subject) -> Sambandha (genitive) -> Adhikarana/Karana/Apadana/Sampradana
 * -> Karma (object) -> Avyaya/Negation -> Kriya (verb/predicate).
 */
export function reconstructAnvaya(analyses: MorphemeAnalysis[]): AnvayaClause {
  const vocatives: MorphemeAnalysis[] = [];
  const subjects: MorphemeAnalysis[] = [];
  const genitives: MorphemeAnalysis[] = [];
  const obliques: MorphemeAnalysis[] = [];
  const objects: MorphemeAnalysis[] = [];
  const particles: MorphemeAnalysis[] = [];
  const verbs: MorphemeAnalysis[] = [];
  const unresolvedTokens: string[] = [];

  for (const m of analyses) {
    if (!m.resolved) {
      unresolvedTokens.push(m.surfaceToken);
    }
    switch (m.karaka) {
      case "sambodhana":
        vocatives.push(m);
        break;
      case "karta":
        subjects.push(m);
        break;
      case "sambandha":
        genitives.push(m);
        break;
      case "adhikarana":
      case "karana":
      case "apadana":
      case "sampradana":
        obliques.push(m);
        break;
      case "karma":
        objects.push(m);
        break;
      case "avyaya":
        particles.push(m);
        break;
      case "kriya":
        verbs.push(m);
        break;
      default:
        obliques.push(m);
        break;
    }
  }

  const orderedTokens = [
    ...vocatives,
    ...subjects,
    ...genitives,
    ...obliques,
    ...objects,
    ...particles,
    ...verbs,
  ];

  const hasSubjectOrNominal = subjects.length > 0 || objects.length > 0;
  const hasPredicateOrVerb = verbs.length > 0 || (subjects.length > 0 && analyses.length >= 2);
  const hasNegation = analyses.some((m) => m.isNegation);
  const resolvedCount = analyses.filter((m) => m.resolved).length;
  const structuralConfidence =
    analyses.length === 0 ? 0 : Number((resolvedCount / analyses.length).toFixed(2));

  return {
    orderedTokens,
    hasSubjectOrNominal,
    hasPredicateOrVerb,
    hasNegation,
    unresolvedTokens,
    structuralConfidence,
  };
}

export function reconstructMultiClauseAnvaya(
  clauseAnalyses: MorphemeAnalysis[][]
): MultiClauseAnvaya {
  const clauses = clauseAnalyses.map(reconstructAnvaya);
  const orderedTokens = clauses.flatMap((c) => c.orderedTokens);
  const unresolvedTokens = clauses.flatMap((c) => c.unresolvedTokens);
  const hasSubjectOrNominal = clauses.some((c) => c.hasSubjectOrNominal);
  const hasPredicateOrVerb = clauses.every((c) => c.hasPredicateOrVerb);
  const hasNegation = clauses.some((c) => c.hasNegation);
  const totalToks = orderedTokens.length;
  const resolvedToks = orderedTokens.filter((m) => m.resolved).length;

  return {
    clauses,
    orderedTokens,
    hasSubjectOrNominal,
    hasPredicateOrVerb,
    hasNegation,
    unresolvedTokens,
    structuralConfidence: totalToks === 0 ? 0 : Number((resolvedToks / totalToks).toFixed(2)),
  };
}
