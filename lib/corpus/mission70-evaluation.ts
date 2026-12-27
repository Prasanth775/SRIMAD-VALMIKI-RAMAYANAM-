import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { orchestrateMission68 } from "./mission68-engine-orchestrator";
import { auditPropositionCompleteness70 } from "./mission70-proposition-deep-audit";
import { retrieveRankedStoryContext70 } from "./mission70-story-retrieval-upgrade";

export interface Mission70EvalMetrics {
  heuristicDisclaimer: string;
  totalSamples: number;
  kandasCovered: number[];
  propositionPreservation: number;
  storyContextCorrectness: number;
  characterAccuracy: number;
  dialogueAccuracy: number;
  teluguNaturalness: number;
  hallucinationRate: number;
  acceptanceRate: number;
}

export function evaluateSamples70(
  samples: ShlokaInputRecord[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  disabledEngines?: Set<string>
): Mission70EvalMetrics {
  const n = Math.max(1, samples.length);
  let propSum = 0;
  let storyOk = 0;
  let charSum = 0;
  let dialSum = 0;
  let natSum = 0;
  let hallCount = 0;
  let acceptedCount = 0;

  for (const r of samples) {
    const res = orchestrateMission68(r, graph, registry, false, {
      disabledEngines,
      preferExistingValid: true,
    });
    const te = res.consensus.finalTelugu || r.teluguExplanation || "";
    const propAudit = auditPropositionCompleteness70(r, te, graph, registry);
    const story = retrieveRankedStoryContext70(r, graph);
    const hasStory = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(te);

    propSum += propAudit.propositionCoverage;
    if (hasStory || !story.safeToAttach) storyOk++;
    const m = res.consensus.metrics!;
    charSum += m.characterAccuracy;
    dialSum += m.dialogueAccuracy;
    natSum += m.teluguNaturalness;
    if (m.hallucinationCaught) hallCount++;
    if (res.consensus.accepted) acceptedCount++;
  }

  return {
    heuristicDisclaimer: "All automated metrics are heuristic estimates, not human linguistic certification.",
    totalSamples: samples.length,
    kandasCovered: Array.from(new Set(samples.map((s) => s.kanda))).sort((a, b) => a - b),
    propositionPreservation: Number((propSum / n).toFixed(3)),
    storyContextCorrectness: Number((storyOk / n).toFixed(3)),
    characterAccuracy: Number((charSum / n).toFixed(3)),
    dialogueAccuracy: Number((dialSum / n).toFixed(3)),
    teluguNaturalness: Number((natSum / n).toFixed(3)),
    hallucinationRate: Number((hallCount / n).toFixed(4)),
    acceptanceRate: Number((acceptedCount / n).toFixed(3)),
  };
}
