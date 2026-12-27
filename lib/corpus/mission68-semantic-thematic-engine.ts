import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";
import { type PropositionEngineResult } from "./mission68-proposition-engine";
import {
  evaluateSemanticPrecision,
  type SemanticPrecisionResult,
} from "./mission65-semantic-precision";

export type SemanticThematicResult = SemanticPrecisionResult;

export function runEngine9SemanticThematic(
  record: ShlokaInputRecord,
  teluguText: string,
  props: PropositionEngineResult,
  registry: UnifiedKnowledgeRegistry
): SemanticThematicResult {
  return evaluateSemanticPrecision(record, teluguText, props, registry);
}
