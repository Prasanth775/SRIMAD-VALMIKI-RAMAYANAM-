import type { AnalyzedToken } from "./types";

/**
 * Module 10: Negation Detection
 */
export function detectNegation(tokens: AnalyzedToken[]): {
  negated: boolean;
  isProhibitive: boolean;
  negationTokens: string[];
} {
  const negTokens = tokens.filter((t) => t.isNegation).map((t) => t.normalized);
  return {
    negated: negTokens.length > 0,
    isProhibitive: negTokens.includes("मा"),
    negationTokens: negTokens,
  };
}
