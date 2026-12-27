import { type ShlokaInputRecord } from "./mission63-story-graph";
import { type NegationLogicResult } from "./mission68-negation-logic-engine";
import { type SanskritLexicalResult } from "./mission68-sanskrit-lexical-engine";

export interface EnglishCrossVerificationResult {
  aligned: boolean;
  negationAgreement: boolean;
  englishClauseCount: number;
  sanskritEvidenceCount: number;
  contradictions: string[];
}

export function runEngine6EnglishVerification(
  record: ShlokaInputRecord,
  lexical: SanskritLexicalResult,
  logic: NegationLogicResult
): EnglishCrossVerificationResult {
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const contradictions: string[] = [];

  // Sanskrit negation must not be contradicted if English is purely affirmative with no negation cue
  const negationAgreement = !(logic.sanskritNegation && !logic.englishNegation && !/\b(?:unconquerable|invincible|cannot|unable|not)\b/i.test(en));
  if (!negationAgreement) {
    contradictions.push("SANSKRIT_NEGATION_NOT_REFLECTED_IN_ENGLISH");
  }

  const englishClauseCount = en
    .split(/(?<=[.!?;])\s+|\b(?:and|but)\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 5).length;

  return {
    aligned: contradictions.length === 0 && en.length > 0,
    negationAgreement,
    englishClauseCount,
    sanskritEvidenceCount: lexical.knownVocab.length + lexical.dhatusFound.length,
    contradictions,
  };
}
