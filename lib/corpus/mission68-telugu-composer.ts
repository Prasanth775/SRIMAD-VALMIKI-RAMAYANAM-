import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { composeMission65Telugu } from "./mission65-telugu-composer";
import { type CharacterDialogueResult } from "./mission68-character-dialogue-engine";
import { type PropositionEngineResult } from "./mission68-proposition-engine";
import { type StoryIntelligenceResult } from "./mission68-story-intelligence-engine";

export type SentenceEvidenceClass =
  | "DIRECT_SANSKRIT_MEANING"
  | "SUPPORTED_SEMANTIC_PARAPHRASE"
  | "VERIFIED_STORY_CONTEXT"
  | "CONTEXTUAL_EXPLANATION"
  | "UNCERTAIN_REVIEW_REQUIRED";

export interface ClassifiedSentence {
  sentence: string;
  evidenceClass: SentenceEvidenceClass;
  supportingEngines: string[];
}

export interface TeluguComposerResult {
  candidateTelugu: string;
  classifiedSentences: ClassifiedSentence[];
}

const STORY_RX = /(?:కాండలోని|సర్గలో|కథాభాగంలో|కథా సన్నివేశం|వృత్తాంతం కొనసాగుతోంది)/;
const DIALOGUE_RX = /(?:సంభాషణ|వివరిస్తున్నారు|తెలియజేస్తున్నారు|మార్గదర్శకంగా)/;

export function runEngine10TeluguComposer(
  record: ShlokaInputRecord,
  props: PropositionEngineResult,
  story: StoryIntelligenceResult,
  dialogue: CharacterDialogueResult,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  existingValidTelugu?: string
): TeluguComposerResult {
  const rawCandidate = composeMission65Telugu(
    record,
    props,
    graph,
    registry,
    existingValidTelugu
  );

  // Respect E7 / E8 disabling: only include story/dialogue sentences if E7/E8 produced them
  const rawSents = rawCandidate
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sents = rawSents.filter((sent) => {
    if (STORY_RX.test(sent) && !story.hasSupportedStoryContext) return false;
    if (DIALOGUE_RX.test(sent) && !dialogue.isDialogue) return false;
    return true;
  });
  const candidateTelugu = sents.join(" ").trim() || rawCandidate;

  const classifiedSentences: ClassifiedSentence[] = sents.map((sent) => {
    if (STORY_RX.test(sent)) {
      return {
        sentence: sent,
        evidenceClass: story.hasSupportedStoryContext
          ? "VERIFIED_STORY_CONTEXT"
          : "UNCERTAIN_REVIEW_REQUIRED",
        supportingEngines: ["E7_STORY_INTELLIGENCE"],
      };
    }
    if (DIALOGUE_RX.test(sent)) {
      return {
        sentence: sent,
        evidenceClass: dialogue.isDialogue
          ? "CONTEXTUAL_EXPLANATION"
          : "UNCERTAIN_REVIEW_REQUIRED",
        supportingEngines: ["E8_CHARACTER_DIALOGUE"],
      };
    }
    if (/సంస్కృత శ్లోక పదాల/.test(sent)) {
      return {
        sentence: sent,
        evidenceClass: "DIRECT_SANSKRIT_MEANING",
        supportingEngines: ["E1_LEXICAL", "E4_PROPOSITION"],
      };
    }
    return {
      sentence: sent,
      evidenceClass: "SUPPORTED_SEMANTIC_PARAPHRASE",
      supportingEngines: ["E4_PROPOSITION", "E6_ENGLISH_VERIFICATION"],
    };
  });

  return {
    candidateTelugu,
    classifiedSentences,
  };
}
