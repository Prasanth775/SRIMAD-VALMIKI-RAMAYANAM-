import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";
import {
  auditMeaningCompleteness,
  type MeaningCompletenessAudit,
} from "./mission65-meaning-completeness";
import { type PropositionEngineResult } from "./mission68-proposition-engine";

export type CompletenessAuditResult = MeaningCompletenessAudit;

export function runEngine13Completeness(
  record: ShlokaInputRecord,
  teluguText: string,
  props: PropositionEngineResult,
  registry: UnifiedKnowledgeRegistry
): CompletenessAuditResult {
  return auditMeaningCompleteness(
    { ...record, teluguExplanation: teluguText },
    props,
    registry
  );
}
