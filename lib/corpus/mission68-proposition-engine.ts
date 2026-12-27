import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import {
  extractFullPropositions,
  type ExtractedPropositions,
} from "./mission65-proposition-engine";

export type PropositionEngineResult = ExtractedPropositions;

export function runEngine4Proposition(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): PropositionEngineResult {
  return extractFullPropositions(record, graph, registry);
}
