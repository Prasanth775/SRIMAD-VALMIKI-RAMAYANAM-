import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { type Mission62Classification } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import {
  analyzeExistingExplanation,
  analyzeSanskritEnglishMeaning,
} from "./mission64-meaning-analyzer";
import {
  validateMission64Quality,
  type Mission64QualityGateResult,
} from "./mission64-quality-validator";
import { composeExpandedTelugu } from "./mission64-telugu-composer";

export interface Mission64ProcessResult {
  improved: boolean;
  alreadySufficient: boolean;
  reviewRequired: boolean;
  teluguExplanation: string;
  classification: Mission62Classification;
  beforeWordCount: number;
  afterWordCount: number;
  qualityGate: Mission64QualityGateResult;
}

export function processSingleShlokaMission64(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): Mission64ProcessResult {
  const beforeTe = (record.teluguExplanation || "").trim();
  const beforeWc = countTeluguWords(beforeTe);

  const existingAnalysis = analyzeExistingExplanation(record, registry);
  if (!existingAnalysis.needsImprovement) {
    const gate = validateMission64Quality(record, beforeTe, graph, registry);
    return {
      improved: false,
      alreadySufficient: true,
      reviewRequired: record.matchType === "PENDING",
      teluguExplanation: beforeTe,
      classification: (record.matchType as Mission62Classification) || gate.verification.classification,
      beforeWordCount: beforeWc,
      afterWordCount: beforeWc,
      qualityGate: gate,
    };
  }

  const meaningAnalysis = analyzeSanskritEnglishMeaning(record, graph, registry);
  const candidateTe = composeExpandedTelugu(record, existingAnalysis, meaningAnalysis, graph);
  const gate = validateMission64Quality(record, candidateTe, graph, registry);

  if (!gate.passed || !candidateTe) {
    const origGate = validateMission64Quality(record, beforeTe, graph, registry);
    return {
      improved: false,
      alreadySufficient: false,
      reviewRequired: record.matchType === "PENDING" || !origGate.passed,
      teluguExplanation: beforeTe,
      classification: (record.matchType as Mission62Classification) || "REVIEW_REQUIRED",
      beforeWordCount: beforeWc,
      afterWordCount: beforeWc,
      qualityGate: origGate,
    };
  }

  const afterWc = countTeluguWords(candidateTe);
  const meaningfulChange =
    candidateTe !== beforeTe &&
    (record.matchType === "PENDING" ||
      existingAnalysis.missingComponents.includes("VALID_MEANING") ||
      existingAnalysis.hasDuplicateSentences ||
      afterWc >= beforeWc + 5);

  if (!meaningfulChange) {
    const origGate = validateMission64Quality(record, beforeTe, graph, registry);
    return {
      improved: false,
      alreadySufficient: true,
      reviewRequired: record.matchType === "PENDING",
      teluguExplanation: beforeTe,
      classification: (record.matchType as Mission62Classification) || origGate.verification.classification,
      beforeWordCount: beforeWc,
      afterWordCount: beforeWc,
      qualityGate: origGate,
    };
  }

  return {
    improved: true,
    alreadySufficient: false,
    reviewRequired: false,
    teluguExplanation: candidateTe,
    classification: gate.verification.classification,
    beforeWordCount: beforeWc,
    afterWordCount: afterWc,
    qualityGate: gate,
  };
}
