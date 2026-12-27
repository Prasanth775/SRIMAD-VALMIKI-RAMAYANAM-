import type { SclCandidateAnalysis, SclProvenanceRecord } from "./scl-provenance";

/**
 * Normalizes raw tab/slash-separated SCL morph/sandhi/compound output into structured candidates.
 * Never invents missing fields and preserves all ambiguous alternatives.
 */
export function normalizeSclMorphOutput(
  surfaceForm: string,
  rawLines: string[],
  provenance: SclProvenanceRecord
): SclCandidateAnalysis[] {
  const cleaned = rawLines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];

  const total = cleaned.length;
  return cleaned.map((line) => {
    const lemmaMatch = line.match(/^([^\s/<]+)/);
    const vibMatch = line.match(/\b(1|2|3|4|5|6|7|8)\b/);
    const genderMatch = line.match(/\b(puM|swrI|napuM|masculine|feminine|neuter)\b/i);
    const numMatch = line.match(/\b(eka|xvi|bahu|singular|dual|plural)\b/i);
    return {
      surfaceForm,
      lemma: lemmaMatch ? lemmaMatch[1] : null,
      dhatu: null,
      pos: null,
      gender: genderMatch ? genderMatch[1] : null,
      number: numMatch ? numMatch[1] : null,
      vibhakti: vibMatch ? Number(vibMatch[1]) : null,
      person: null,
      lakara: null,
      sandhiParts: [],
      compoundComponents: [],
      glossEn: null,
      glossTe: null,
      confidence: total === 1 ? 0.85 : Number((1 / total).toFixed(2)),
      ambiguousAlternativesCount: Math.max(0, total - 1),
      provenance,
    };
  });
}
