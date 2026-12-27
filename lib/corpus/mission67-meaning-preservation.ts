import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { discoverMissingMeanings } from "./mission66-meaning-gap-engine";

export interface MeaningPreservationCheck {
  missingLabels: string[];
  recommendedAdditions: string[];
  allImportantPreserved: boolean;
}

export function checkMeaningPreservation(
  record: ShlokaInputRecord,
  currentTelugu: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): MeaningPreservationCheck {
  const props = extractFullPropositions(record, graph, registry);
  const gaps = discoverMissingMeanings(record, currentTelugu, graph, registry);
  const recommendedAdditions: string[] = [];

  for (const part of gaps.directMeaningParts) {
    recommendedAdditions.push(part);
  }
  if (gaps.significancePart) {
    recommendedAdditions.push(gaps.significancePart);
  }
  if (gaps.dialogueContextPart) {
    recommendedAdditions.push(gaps.dialogueContextPart);
  }
  if (gaps.storyContextPart) {
    recommendedAdditions.push(gaps.storyContextPart);
  }

  // Ensure negation is never lost
  if (
    props.hasNegation &&
    !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే|ప్రతికూల)/.test(currentTelugu) &&
    !recommendedAdditions.some((a) => /(?:లేదు|ప్రతికూల|నిషేధ)/.test(a))
  ) {
    recommendedAdditions.unshift("ఈ శ్లోకంలో ప్రతికూల లేదా నిషేధపూర్వకమైన భావం స్పష్టంగా వ్యక్తమవుతోంది.");
  }

  return {
    missingLabels: gaps.missingGapLabels,
    recommendedAdditions,
    allImportantPreserved: recommendedAdditions.length === 0,
  };
}
