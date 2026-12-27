import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import {
  evaluateAcceptanceGate71,
  type AcceptanceGateClassification,
} from "./mission71-acceptance-gate";
import { retrieveRankedStoryContext70 } from "./mission70-story-retrieval-upgrade";

export interface Mission71EvalResult {
  heuristicDisclaimer: string;
  totalSamples: number;
  kandasCovered: number[];
  propositionCompleteness: number;
  directMeaningAccuracy: number;
  storyContextCorrectness: number;
  characterAccuracy: number;
  dialogueAccuracy: number;
  teluguNaturalness: number;
  hallucinationRate: number;
  incompleteAcceptanceCount: number;
  falseRejectionCount: number;
  classificationCounts: Record<AcceptanceGateClassification, number>;
}

export function evaluateSamples71(
  samples: ShlokaInputRecord[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): Mission71EvalResult {
  const classificationCounts: Record<AcceptanceGateClassification, number> = {
    COMPLETE_DIRECT_MEANING: 0,
    COMPLETE_WITH_VERIFIED_CONTEXT: 0,
    CORRECT_DIRECT_CONTEXT_MISSING: 0,
    INCOMPLETE_MEANING: 0,
    CONTRADICTORY_MEANING: 0,
    HUMAN_REVIEW_REQUIRED: 0,
  };

  let propSum = 0;
  let directOk = 0;
  let storyOk = 0;
  let charOk = 0;
  let dialOk = 0;
  let natOk = 0;
  let hallCount = 0;
  let incompleteAccepted = 0;
  let falseRejected = 0;

  for (const r of samples) {
    const te = (r.teluguExplanation || "").trim();
    const gate = evaluateAcceptanceGate71(r, te, graph, registry);
    const story = retrieveRankedStoryContext70(r, graph);

    classificationCounts[gate.classification]++;
    propSum += gate.propositionCoverage;
    if (gate.actorActionValid) directOk++;
    if (gate.hasStoryContext || !story.safeToAttach) storyOk++;
    if (gate.actorActionValid && gate.negationAccurate) charOk++;
    if (graph.coordToDialogue.has(r.coordinate) ? /సంభాషణ|వినండి|అడిగారు|వివరిస్తున్నారు/.test(te) : true) dialOk++;
    if (gate.naturalTelugu) natOk++;
    if (gate.classification === "CONTRADICTORY_MEANING") hallCount++;
    if (gate.accepted && gate.propositionCoverage < 0.7) incompleteAccepted++;
    if (!gate.accepted && gate.propositionCoverage >= 0.7 && gate.actorActionValid && gate.negationAccurate) {
      falseRejected++;
    }
  }

  const n = Math.max(1, samples.length);
  return {
    heuristicDisclaimer: "All automated metrics are heuristic estimates, not human linguistic certification.",
    totalSamples: samples.length,
    kandasCovered: Array.from(new Set(samples.map((s) => s.kanda))).sort((a, b) => a - b),
    propositionCompleteness: Number((propSum / n).toFixed(3)),
    directMeaningAccuracy: Number((directOk / n).toFixed(3)),
    storyContextCorrectness: Number((storyOk / n).toFixed(3)),
    characterAccuracy: Number((charOk / n).toFixed(3)),
    dialogueAccuracy: Number((dialOk / n).toFixed(3)),
    teluguNaturalness: Number((natOk / n).toFixed(3)),
    hallucinationRate: Number((hallCount / n).toFixed(4)),
    incompleteAcceptanceCount: incompleteAccepted,
    falseRejectionCount: falseRejected,
    classificationCounts,
  };
}
