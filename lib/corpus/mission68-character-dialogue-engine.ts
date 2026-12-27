import {
  extractLayerCConversationContext,
  type LayerCConversationContext,
} from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { type PropositionEngineResult } from "./mission68-proposition-engine";

export interface CharacterDialogueResult extends LayerCConversationContext {
  characters: string[];
  hasUnresolvedPronouns: boolean;
}

export function runEngine8CharacterDialogue(
  record: ShlokaInputRecord,
  props: PropositionEngineResult,
  graph: RamayanaStoryGraph
): CharacterDialogueResult {
  const layerC = extractLayerCConversationContext(record, graph);
  const en = (record.englishExplanation || "").trim();
  const hasPronoun = /\b(?:he|she|him|her|his|they|them|their|I|my|you|your)\b/i.test(en);

  return {
    ...layerC,
    characters: props.characters,
    hasUnresolvedPronouns: hasPronoun && props.characters.length === 0 && !layerC.speaker,
  };
}
