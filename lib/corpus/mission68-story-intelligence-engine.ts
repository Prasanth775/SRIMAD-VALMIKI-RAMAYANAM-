import {
  extractLayerBStoryContext,
  type LayerBStoryContext,
} from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";

export interface StoryIntelligenceResult extends LayerBStoryContext {
  hasSupportedStoryContext: boolean;
}

export function runEngine7StoryIntelligence(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph
): StoryIntelligenceResult {
  const layerB = extractLayerBStoryContext(record, graph);
  const hasSupportedStoryContext = Boolean(
    layerB.sargaNode &&
      layerB.storySentenceTe &&
      (layerB.sargaNode.dominantThemes.length > 0 ||
        layerB.sargaNode.dominantCharacters.length > 0 ||
        layerB.sargaNode.dominantLocations.length > 0)
  );
  return {
    ...layerB,
    hasSupportedStoryContext,
  };
}
