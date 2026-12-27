import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import {
  auditPropositionCompleteness70,
  type PropositionDimension,
} from "./mission70-proposition-deep-audit";

export interface IncompleteAcceptanceAudit71 {
  totalAudited: number;
  incompleteCount: number;
  missingDimensionCounts: Partial<Record<PropositionDimension, number>>;
  samples: Array<{
    coordinate: string;
    propositionCoverage: number;
    missingDimensions: PropositionDimension[];
  }>;
}

export function auditIncompleteAccepted71(
  records: ShlokaInputRecord[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): IncompleteAcceptanceAudit71 {
  const missingDimensionCounts: Partial<Record<PropositionDimension, number>> = {};
  const samples: IncompleteAcceptanceAudit71["samples"] = [];
  let incompleteCount = 0;

  for (const r of records) {
    const te = (r.teluguExplanation || "").trim();
    const audit = auditPropositionCompleteness70(r, te, graph, registry);
    if (audit.propositionCoverage < 0.75) {
      incompleteCount++;
      for (const d of audit.missingDimensions) {
        missingDimensionCounts[d] = (missingDimensionCounts[d] || 0) + 1;
      }
      if (samples.length < 150) {
        samples.push({
          coordinate: r.coordinate,
          propositionCoverage: audit.propositionCoverage,
          missingDimensions: audit.missingDimensions,
        });
      }
    }
  }

  return {
    totalAudited: records.length,
    incompleteCount,
    missingDimensionCounts,
    samples,
  };
}
