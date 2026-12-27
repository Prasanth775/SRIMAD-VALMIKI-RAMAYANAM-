import { type SanskritLexicalResult } from "./mission68-sanskrit-lexical-engine";

export interface MorphologyCue {
  token: string;
  possibleForms: string[];
  ambiguous: boolean;
}

export interface SanskritMorphologyResult {
  cues: MorphologyCue[];
  hasImperativeOrRequest: boolean;
  hasPastTense: boolean;
  hasGenitiveOrLocative: boolean;
  ambiguityCount: number;
}

export function runEngine2Morphology(
  lexical: SanskritLexicalResult
): SanskritMorphologyResult {
  const cues: MorphologyCue[] = [];
  let hasImperativeOrRequest = false;
  let hasPastTense = false;
  let hasGenitiveOrLocative = false;

  for (const tok of lexical.normalizedTokens) {
    const forms: string[] = [];
    if (/(?:स्व|तु|हि|धत्स्व|शृणु|पश्य)$/.test(tok)) {
      forms.push("imperative_verb");
      hasImperativeOrRequest = true;
    }
    if (/(?:त्|अत्|आम्|उः|उवाच|ददर्श|जगाम)$/.test(tok)) {
      forms.push("past_finite_verb");
      hasPastTense = true;
    }
    if (/(?:स्य|नः|णः)$/.test(tok)) {
      forms.push("genitive_or_ablative_singular");
      hasGenitiveOrLocative = true;
    }
    if (/(?:ए|इ|आम्|सु|षु)$/.test(tok)) {
      forms.push("locative_or_feminine_case");
      hasGenitiveOrLocative = true;
    }
    if (/(?:म्|अम्)$/.test(tok)) {
      forms.push("accusative_or_neuter_nominative");
    }
    if (/(?:ः|स्)$/.test(tok)) {
      forms.push("nominative_masculine_or_visarga");
    }
    if (forms.length > 0) {
      cues.push({
        token: tok,
        possibleForms: forms,
        ambiguous: forms.length > 1 || forms[0].includes("_or_"),
      });
    }
  }

  return {
    cues,
    hasImperativeOrRequest,
    hasPastTense,
    hasGenitiveOrLocative,
    ambiguityCount: cues.filter((c) => c.ambiguous).length,
  };
}
