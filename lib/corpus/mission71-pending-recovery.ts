import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { classifyAndRecoverPending70 } from "./mission70-pending-recovery";
import { evaluateAcceptanceGate71 } from "./mission71-acceptance-gate";
import { reconstructExplanation71 } from "./mission71-explanation-reconstruction";

export function recoverPending71(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
) {
  const base = classifyAndRecoverPending70(record, graph, registry);
  if (base.recovered) {
    const rec = reconstructExplanation71(record, base.teluguExplanation, graph, registry);
    const gate = evaluateAcceptanceGate71(record, rec.reconstructedTelugu, graph, registry);
    if (gate.accepted) {
      return {
        ...base,
        teluguExplanation: rec.reconstructedTelugu,
        gateClassification: gate.classification,
      };
    }
    return {
      ...base,
      gateClassification: gate.classification,
    };
  }

  return {
    ...base,
    gateClassification: "HUMAN_REVIEW_REQUIRED" as const,
  };
}
