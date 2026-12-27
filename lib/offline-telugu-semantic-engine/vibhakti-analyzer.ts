import type { AnalyzedToken } from "./types";

/**
 * Module 5: Vibhakti & Case Analyzer
 */
export function identifyVibhaktiAndKaraka(token: AnalyzedToken): {
  vibhakti: number | null;
  karaka: string | null;
} {
  const m = token.bestMorph;
  if (!m) return { vibhakti: null, karaka: null };
  return {
    vibhakti: m.vibhakti ?? null,
    karaka: m.karaka ?? null,
  };
}
