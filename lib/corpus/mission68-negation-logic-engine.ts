import { type ShlokaInputRecord } from "./mission63-story-graph";
import { type PropositionEngineResult } from "./mission68-proposition-engine";

export interface NegationLogicResult {
  hasNegation: boolean;
  sanskritNegation: boolean;
  englishNegation: boolean;
  hasPermissionOrProhibition: boolean;
  hasRequestOrCommand: boolean;
  hasCondition: boolean;
  hasComparison: boolean;
  hasCauseEffect: boolean;
  hasContrastOrEmphasis: boolean;
}

export function runEngine5NegationLogic(
  record: ShlokaInputRecord,
  props: PropositionEngineResult
): NegationLogicResult {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();

  const sanskritNegation = /(?:^|\s)(?:न|मा|नहि|नैव)(?:\s|$)|अजय्य|अधृष्य|न\s+मुञ्चामि/.test(sk);
  const englishNegation = props.hasNegation;

  return {
    hasNegation: sanskritNegation || englishNegation,
    sanskritNegation,
    englishNegation,
    hasPermissionOrProhibition: /\b(?:forbid|prohibit|allow|permit|must not|should not|cannot)\b/i.test(en),
    hasRequestOrCommand: props.hasConditionOrRequest,
    hasCondition: /\b(?:if|unless|when|provided)\b/i.test(en),
    hasComparison: /\b(?:like|as|resembles|similar)\b|इव|यथा|सदृश/i.test(`${en} ${sk}`),
    hasCauseEffect: props.hasCauseOrConsequence,
    hasContrastOrEmphasis: /\b(?:but|however|though|although|yet|indeed|verily)\b/i.test(en),
  };
}
