import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { resolveCharactersWithAmbiguity } from "./mission70-character-resolution";
import {
  scoreContextEvidence,
  type RankedStoryContext,
} from "./mission70-context-ranking";

export interface StoryRetrievalUpgradeResult extends RankedStoryContext {
  prevCoord: string | null;
  nextCoord: string | null;
  dialogueSpeaker: string | null;
  dialogueListener: string | null;
}

export function retrieveRankedStoryContext70(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph
): StoryRetrievalUpgradeResult {
  const charRes = resolveCharactersWithAmbiguity(record, graph);
  const ranked = scoreContextEvidence(record, graph, charRes);

  return {
    ...ranked,
    prevCoord: graph.coordToPrev.get(record.coordinate) || null,
    nextCoord: graph.coordToNext.get(record.coordinate) || null,
    dialogueSpeaker: charRes.speaker,
    dialogueListener: charRes.listener,
  };
}
