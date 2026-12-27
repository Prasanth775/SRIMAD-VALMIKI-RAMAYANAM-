import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { auditRecordHallucinations } from "./mission65-hallucination-audit";
import { runEngine11TeluguNaturalness } from "./mission68-telugu-naturalness-engine";
import { auditPropositionCompleteness70 } from "./mission70-proposition-deep-audit";
import { retrieveRankedStoryContext70 } from "./mission70-story-retrieval-upgrade";

export type AcceptanceGateClassification =
  | "COMPLETE_DIRECT_MEANING"
  | "COMPLETE_WITH_VERIFIED_CONTEXT"
  | "CORRECT_DIRECT_CONTEXT_MISSING"
  | "INCOMPLETE_MEANING"
  | "CONTRADICTORY_MEANING"
  | "HUMAN_REVIEW_REQUIRED";

export interface AcceptanceGateResult71 {
  classification: AcceptanceGateClassification;
  accepted: boolean;
  propositionCoverage: number;
  negationAccurate: boolean;
  actorActionValid: boolean;
  naturalTelugu: boolean;
  hasStoryContext: boolean;
  reasons: string[];
}

export function evaluateAcceptanceGate71(
  record: ShlokaInputRecord,
  teluguText: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): AcceptanceGateResult71 {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const te = (teluguText || "").trim();
  const reasons: string[] = [];

  if (!te) {
    return {
      classification: "HUMAN_REVIEW_REQUIRED",
      accepted: false,
      propositionCoverage: 0,
      negationAccurate: true,
      actorActionValid: false,
      naturalTelugu: false,
      hasStoryContext: false,
      reasons: ["EMPTY_TELUGU"],
    };
  }

  const props = extractFullPropositions(record, graph, registry);
  const hall = auditRecordHallucinations({ ...record, teluguExplanation: te }, props, registry);
  const ver = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  const nat = runEngine11TeluguNaturalness(te);
  const propAudit = auditPropositionCompleteness70(record, te, graph, registry);
  const story = retrieveRankedStoryContext70(record, graph);

  const negationAccurate = !hall.negationError;
  const actorActionValid = hall.hallucinatedCharacters.length === 0 && ver.valid;
  const naturalTelugu = nat.naturalnessScore >= 0.8 && !nat.hasEnglishLeak;
  const hasStoryContext = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(te);

  if (hall.hallucinatedCharacters.length > 0 || !negationAccurate) {
    reasons.push(...hall.issues);
    return {
      classification: "CONTRADICTORY_MEANING",
      accepted: false,
      propositionCoverage: propAudit.propositionCoverage,
      negationAccurate,
      actorActionValid: false,
      naturalTelugu,
      hasStoryContext,
      reasons,
    };
  }

  if (!ver.valid || !naturalTelugu) {
    reasons.push(...ver.reasons);
    if (!naturalTelugu) reasons.push("TELUGU_NATURALNESS_ISSUE");
    return {
      classification: "HUMAN_REVIEW_REQUIRED",
      accepted: false,
      propositionCoverage: propAudit.propositionCoverage,
      negationAccurate,
      actorActionValid,
      naturalTelugu,
      hasStoryContext,
      reasons,
    };
  }

  if (propAudit.propositionCoverage < 0.7) {
    reasons.push(`MISSING_PROPOSITIONS:${propAudit.missingDimensions.join(",")}`);
    return {
      classification: "INCOMPLETE_MEANING",
      accepted: false,
      propositionCoverage: propAudit.propositionCoverage,
      negationAccurate,
      actorActionValid,
      naturalTelugu,
      hasStoryContext,
      reasons,
    };
  }

  if (!hasStoryContext && story.safeToAttach) {
    return {
      classification: "CORRECT_DIRECT_CONTEXT_MISSING",
      accepted: true,
      propositionCoverage: propAudit.propositionCoverage,
      negationAccurate,
      actorActionValid,
      naturalTelugu,
      hasStoryContext: false,
      reasons: ["DIRECT_MEANING_VALID_CONTEXT_AVAILABLE"],
    };
  }

  return {
    classification: hasStoryContext ? "COMPLETE_WITH_VERIFIED_CONTEXT" : "COMPLETE_DIRECT_MEANING",
    accepted: true,
    propositionCoverage: propAudit.propositionCoverage,
    negationAccurate,
    actorActionValid,
    naturalTelugu,
    hasStoryContext,
    reasons: [],
  };
}
