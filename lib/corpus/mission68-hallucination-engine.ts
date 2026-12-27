import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type ShlokaInputRecord } from "./mission63-story-graph";
import {
  auditRecordHallucinations,
  type HallucinationFinding,
} from "./mission65-hallucination-audit";
import { type PropositionEngineResult } from "./mission68-proposition-engine";

export type HallucinationEngineResult = HallucinationFinding;

export function runEngine12Hallucination(
  record: ShlokaInputRecord,
  teluguText: string,
  props: PropositionEngineResult,
  registry: UnifiedKnowledgeRegistry
): HallucinationEngineResult {
  return auditRecordHallucinations(
    { ...record, teluguExplanation: teluguText },
    props,
    registry
  );
}
