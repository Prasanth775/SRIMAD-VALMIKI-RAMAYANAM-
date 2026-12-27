import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { orchestrateMission68 } from "./mission68-engine-orchestrator";
import { auditPropositionCompleteness70 } from "./mission70-proposition-deep-audit";
import { retrieveRankedStoryContext70 } from "./mission70-story-retrieval-upgrade";

export type AcceptanceAuditLabel =
  | "CORRECTLY_ACCEPTED"
  | "INCOMPLETE_BUT_ACCEPTED"
  | "CORRECT_DIRECT_MISSING_STORY"
  | "INCORRECTLY_ACCEPTED"
  | "CORRECT_MEANING_REJECTED_STRICT"
  | "TRULY_UNRESOLVED";

export interface FalseAcceptanceAuditSummary {
  totalAudited: number;
  counts: Record<AcceptanceAuditLabel, number>;
  samples: Array<{ coordinate: string; label: AcceptanceAuditLabel; note: string }>;
}

export function runFalseAcceptanceAudit70(
  samples: ShlokaInputRecord[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): FalseAcceptanceAuditSummary {
  const counts: Record<AcceptanceAuditLabel, number> = {
    CORRECTLY_ACCEPTED: 0,
    INCOMPLETE_BUT_ACCEPTED: 0,
    CORRECT_DIRECT_MISSING_STORY: 0,
    INCORRECTLY_ACCEPTED: 0,
    CORRECT_MEANING_REJECTED_STRICT: 0,
    TRULY_UNRESOLVED: 0,
  };
  const outSamples: FalseAcceptanceAuditSummary["samples"] = [];

  for (const r of samples) {
    const res = orchestrateMission68(r, graph, registry, false, { preferExistingValid: true });
    const te = res.consensus.finalTelugu || r.teluguExplanation || "";
    const propAudit = auditPropositionCompleteness70(r, te, graph, registry);
    const story = retrieveRankedStoryContext70(r, graph);
    const hasStory = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(te);

    let label: AcceptanceAuditLabel;
    let note = "";

    if (res.consensus.accepted) {
      if ((res.consensus.metrics?.characterAccuracy ?? 1) === 0) {
        label = "INCORRECTLY_ACCEPTED";
        note = "Character conflict detected.";
      } else if (propAudit.propositionCoverage < 0.65) {
        label = "INCOMPLETE_BUT_ACCEPTED";
        note = `Missing propositions: ${propAudit.missingDimensions.join(", ")}`;
      } else if (!hasStory && story.safeToAttach) {
        label = "CORRECT_DIRECT_MISSING_STORY";
        note = `Story context available (${story.sargaKey}, strength=${story.evidenceStrength})`;
      } else {
        label = "CORRECTLY_ACCEPTED";
        note = `Coverage=${propAudit.propositionCoverage}`;
      }
    } else {
      if (propAudit.propositionCoverage >= 0.5 && res.consensus.disagreements.every((d) => !d.includes("UNRELATED_CHARACTER"))) {
        label = "CORRECT_MEANING_REJECTED_STRICT";
        note = res.consensus.disagreements.join("; ");
      } else {
        label = "TRULY_UNRESOLVED";
        note = res.consensus.disagreements.join("; ");
      }
    }

    counts[label]++;
    if (outSamples.length < 120 && label !== "CORRECTLY_ACCEPTED") {
      outSamples.push({ coordinate: r.coordinate, label, note });
    }
  }

  return {
    totalAudited: samples.length,
    counts,
    samples: outSamples,
  };
}
