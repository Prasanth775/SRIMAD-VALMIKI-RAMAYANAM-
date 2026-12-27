import { type SanskritLexicalResult } from "./mission68-sanskrit-lexical-engine";
import { type SanskritMorphologyResult } from "./mission68-morphology-engine";

export interface SyntaxAnvayaResult {
  subjectCandidates: string[];
  objectCandidates: string[];
  predicateCandidates: string[];
  modifiers: string[];
  anvayaOrder: string[];
  hasAmbiguity: boolean;
}

export function runEngine3SyntaxAnvaya(
  lexical: SanskritLexicalResult,
  morphology: SanskritMorphologyResult
): SyntaxAnvayaResult {
  const subjectCandidates: string[] = [];
  const objectCandidates: string[] = [];
  const predicateCandidates: string[] = [];
  const modifiers: string[] = [];

  for (const cue of morphology.cues) {
    if (cue.possibleForms.some((f) => f.includes("nominative"))) {
      subjectCandidates.push(cue.token);
    }
    if (cue.possibleForms.some((f) => f.includes("accusative"))) {
      objectCandidates.push(cue.token);
    }
    if (cue.possibleForms.some((f) => f.includes("verb"))) {
      predicateCandidates.push(cue.token);
    }
    if (cue.possibleForms.some((f) => f.includes("genitive") || f.includes("locative"))) {
      modifiers.push(cue.token);
    }
  }

  for (const d of lexical.dhatusFound) {
    if (!predicateCandidates.includes(d)) predicateCandidates.push(d);
  }

  const anvayaOrder = Array.from(
    new Set([...subjectCandidates, ...modifiers, ...objectCandidates, ...predicateCandidates])
  );

  return {
    subjectCandidates,
    objectCandidates,
    predicateCandidates,
    modifiers,
    anvayaOrder,
    hasAmbiguity: morphology.ambiguityCount > 0 || subjectCandidates.length > 1,
  };
}
