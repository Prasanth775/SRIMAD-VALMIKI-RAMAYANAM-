import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { resolveCharactersWithAmbiguity } from "./mission70-character-resolution";
import { auditPropositionCompleteness70 } from "./mission70-proposition-deep-audit";
import {
  classifyAddedSentence72,
  evaluateIndependentTeluguQuality72,
} from "./mission72-independent-audit";

export type UncertainPropClass73 =
  | "DIRECTLY_SUPPORTED_BY_SANSKRIT"
  | "SUPPORTED_BY_ENGLISH"
  | "VERIFIED_STORY_CONTEXT"
  | "VALID_SEMANTIC_PARAPHRASE"
  | "PARTIALLY_SUPPORTED"
  | "DUPLICATE"
  | "UNSUPPORTED"
  | "CONTRADICTORY"
  | "STILL_UNCERTAIN";

export const BOILERPLATE_PATTERNS_73: RegExp[] = [
  /ఈ శ్లోకంలో వర్ణించబడిన విశేషణాలు మరియు గుణాలు స్పష్టంగా తెలియజేయబడ్డాయి/,
  /ఇందులో ముఖ్యమైన అభ్యర్థన, ఆదేశం లేదా ప్రశ్న స్పష్టంగా వ్యక్తమవుతోంది/,
  /ఈ భావం ఎంతో స్పష్టంగా మరియు ప్రధానంగా నొక్కి చెప్పబడింది/,
  /ఈ విషయంలో స్పష్టమైన నిషేధం లేదా ప్రతికూల భావం వ్యక్తమవుతోంది/,
  /ఈ శ్లోకంలో తగిన కారణం మరియు ఆ తర్వాత చేయవలసిన పరిణామం వివరించబడ్డాయి/,
  /ఇందులో ఒకటి కంటే ఎక్కువ ముఖ్యమైన చర్యలు వరుసగా వివరించబడ్డాయి/,
];

export function reevaluateUncertainProposition73(
  record: ShlokaInputRecord,
  sentence: string,
  earlierSentences: string[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): UncertainPropClass73 {
  const base = classifyAddedSentence72(record, sentence, earlierSentences, graph, registry);
  if (base === "DIRECTLY_SUPPORTED_BY_SANSKRIT") return "DIRECTLY_SUPPORTED_BY_SANSKRIT";
  if (base === "SUPPORTED_BY_ENGLISH") return "SUPPORTED_BY_ENGLISH";
  if (base === "VERIFIED_STORY_CONTEXT") return "VERIFIED_STORY_CONTEXT";
  if (base === "VALID_SEMANTIC_PARAPHRASE") return "VALID_SEMANTIC_PARAPHRASE";
  if (base === "DUPLICATE_PROPOSITION") return "DUPLICATE";
  if (base === "CONTRADICTORY_PROPOSITION") return "CONTRADICTORY";
  if (base === "UNSUPPORTED_ADDITION") return "UNSUPPORTED";

  // Independent check on Sanskrit/English overlap for remaining uncertain sentences
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const ver = verifyThreeSourceMatch(sk, en, sentence, registry, record.matchType);
  if (ver.matchedConcepts.length >= 1 && ver.hallucinatedCharacters.length === 0) {
    return "PARTIALLY_SUPPORTED";
  }
  return "STILL_UNCERTAIN";
}

/**
 * Phase 3: Remove generic template boilerplate sentences when the remaining sentences
 * preserve valid direct/story meaning cleanly, without replacing with another template.
 */
export function repairTemplateBoilerplate73(
  record: ShlokaInputRecord,
  teluguText: string,
  registry: UnifiedKnowledgeRegistry
): { repairedTelugu: string; removedCount: number } {
  const sents = (teluguText || "")
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sents.length <= 1) {
    return { repairedTelugu: teluguText, removedCount: 0 };
  }

  const nonBoilerplate = sents.filter(
    (s) => !BOILERPLATE_PATTERNS_73.some((rx) => rx.test(s))
  );
  if (nonBoilerplate.length === 0 || nonBoilerplate.length === sents.length) {
    return { repairedTelugu: teluguText, removedCount: 0 };
  }

  const candidate = nonBoilerplate.join(" ").trim();
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const ver = verifyThreeSourceMatch(sk, en, candidate, registry, record.matchType);
  if (ver.valid && ver.hallucinatedCharacters.length === 0) {
    return {
      repairedTelugu: candidate,
      removedCount: sents.length - nonBoilerplate.length,
    };
  }

  return { repairedTelugu: teluguText, removedCount: 0 };
}

/**
 * Phase 4 & 6: Independent evaluation gate separating semantic validity for concise paraphrases
 * from completeness, without allowing character substitution or negation reversal.
 */
export function evaluateIndependently73(
  record: ShlokaInputRecord,
  teluguText: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
) {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const te = (teluguText || "").trim();

  const ver = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  const nat = evaluateIndependentTeluguQuality72(te);
  const propAudit = auditPropositionCompleteness70(record, te, graph, registry);
  const props = extractFullPropositions(record, graph, registry);
  const charRes = resolveCharactersWithAmbiguity(record, graph);

  const negationError =
    props.hasNegation &&
    !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే|ప్రతికూల)/.test(te) &&
    ver.matchedConcepts.length > 0;

  const hasStory = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది|సంభాషణ)/.test(te);
  const dialogueOk = graph.coordToDialogue.has(record.coordinate)
    ? /సంభాషణ|వినండి|అడిగారు|వివరిస్తున్నారు|తెలియజేస్తున్నారు/.test(te)
    : true;

  // Accept concise valid paraphrases when character-clean, negation-clean, natural, and core English/Sanskrit valid
  const semanticallyAccepted =
    ver.valid &&
    ver.hallucinatedCharacters.length === 0 &&
    !negationError &&
    nat.score >= 0.75;

  const isComplete = semanticallyAccepted && propAudit.propositionCoverage >= 0.65;

  return {
    semanticallyAccepted,
    isComplete,
    propositionCoverage: propAudit.propositionCoverage,
    englishAligned: ver.valid,
    storyRelevant: hasStory || !charRes.ambiguous,
    characterCorrect: ver.hallucinatedCharacters.length === 0,
    dialogueCorrect: dialogueOk,
    naturalnessScore: nat.score,
    hasUnsupportedAddition: nat.templateBoilerplateCount > 0 || ver.unsupportedRatio > 0.5,
    negationError,
  };
}
