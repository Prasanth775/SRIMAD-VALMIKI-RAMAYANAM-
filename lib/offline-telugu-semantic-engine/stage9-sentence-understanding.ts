import type { SargaSplit } from "./stage1-sanskrit-mastery";
import type { UnifiedSanskritShlokaUnderstanding } from "./stage5-unified-sanskrit-engine";
import {
  analyzeShlokaStage8,
  type Stage8EvidenceCategory,
  type Stage8PredicateType,
  type Stage8ShlokaAnalysis,
  type Stage8TrainedModel,
} from "./stage8-sanskrit-learning";
import type { Stage7ReviewRecord } from "./stage7-sanskrit-review-store";

export interface Stage9Clause {
  clauseType: "main" | "quoted_iti" | "participial" | "secondary_finite" | "conditional_relative";
  predicateToken: string | null;
  predicateType: Stage8PredicateType | "participle" | "secondary";
  subjectToken: string | null;
  objectToken: string | null;
  evidence: Stage8EvidenceCategory;
  tokens: string[];
}

export interface Stage9SemanticRepresentation {
  coordinate: string;
  kaanda: number;
  sarga: number;
  shloka: number;
  split: SargaSplit;
  sourceSanskrit: string;
  participants: {
    agentOrSubject: { token: string | null; evidence: Stage8EvidenceCategory };
    object: { token: string | null; evidence: Stage8EvidenceCategory };
    recipient: { token: string | null; evidence: Stage8EvidenceCategory };
    instrument: { token: string | null; evidence: Stage8EvidenceCategory };
    ablative: { token: string | null; evidence: Stage8EvidenceCategory };
    location: { token: string | null; evidence: Stage8EvidenceCategory };
    vocatives: string[];
    genitives: string[];
  };
  actionsAndStates: {
    mainPredicate: {
      token: string | null;
      predicateType: Stage8PredicateType;
      dhatu: string | null;
      lakara: string | null;
      person: string | null;
      number: string | null;
      evidence: Stage8EvidenceCategory;
    };
    subjectPredicateAgreement: "matched" | "mismatched" | "indeterminate";
    secondaryActions: string[];
  };
  modifiersAndRelationships: {
    compounds: Array<{ token: string; samasaType: string; parts: string[]; evidence: Stage8EvidenceCategory }>;
    sandhiSplits: Array<{ token: string; parts: string[]; evidence: Stage8EvidenceCategory }>;
    similes: Array<{ target: string; marker: string }>;
  };
  negationAndConditions: {
    negated: boolean;
    negationMarkers: string[];
    hasCondition: boolean;
    conditionalMarkers: string[];
    hasRelativeCorrelative: boolean;
    relativeMarkers: string[];
  };
  clauses: Stage9Clause[];
  anvaya: {
    primary: string[];
    alternatives: string[][];
    uncertain: boolean;
  };
  sargaContext: UnifiedSanskritShlokaUnderstanding["sargaContext"];
  unresolvedRelationships: string[];
  evidenceSummary: {
    ruleAttestedTokens: number;
    learnedPredictionTokens: number;
    humanVerifiedTokens: number;
    unresolvedTokens: number;
    overallConfidence: number;
    humanVerifiedReferenceUsed: boolean;
  };
}

const NEGATION_TOKENS = new Set(["न", "मा", "नहि", "नैव", "नो"]);
const CONDITIONAL_TOKENS = new Set(["यदि", "चेत्", "तर्हि"]);
const RELATIVE_TOKENS = new Set(["यः", "या", "यत्", "यदा", "यत्र", "यथा", "येन", "यस्य", "ततः", "तदा", "तत्र", "तथा"]);

export function buildStage9SemanticRepresentation(params: {
  understanding: UnifiedSanskritShlokaUnderstanding;
  split: SargaSplit;
  model: Stage8TrainedModel | null;
  goldRecords: Record<string, Stage7ReviewRecord>;
}): { stage8: Stage8ShlokaAnalysis; semantic: Stage9SemanticRepresentation } {
  const { understanding, split, model, goldRecords } = params;
  const stage8 = analyzeShlokaStage8({ understanding, split, model, goldRecords });

  const tokenEvidence = (tokStr: string | null): Stage8EvidenceCategory => {
    if (!tokStr) return "unresolved";
    const found = stage8.tokens.find((t) => t.normalized === tokStr);
    return found ? found.evidenceCategory : "unresolved";
  };

  const predTok = stage8.tokens.find((t) => t.normalized === stage8.predicateToken) || null;

  const negationMarkers = stage8.tokens
    .filter((t) => NEGATION_TOKENS.has(t.normalized))
    .map((t) => t.normalized);
  const conditionalMarkers = stage8.tokens
    .filter((t) => CONDITIONAL_TOKENS.has(t.normalized))
    .map((t) => t.normalized);
  const relativeMarkers = stage8.tokens
    .filter((t) => RELATIVE_TOKENS.has(t.normalized))
    .map((t) => t.normalized);

  const hasRelPair =
    relativeMarkers.some((m) => m.startsWith("य")) &&
    relativeMarkers.some((m) => m.startsWith("त"));

  const clauses: Stage9Clause[] = [
    {
      clauseType: "main",
      predicateToken: stage8.predicateToken,
      predicateType: stage8.predicateType,
      subjectToken: stage8.subjectToken,
      objectToken: stage8.objectToken,
      evidence: stage8.predicateType === "unresolved" ? "unresolved" : tokenEvidence(stage8.predicateToken),
      tokens: stage8.anvayaPrimary,
    },
  ];

  for (const sc of understanding.secondaryClauses) {
    clauses.push({
      clauseType: sc.clauseType,
      predicateToken: sc.verbToken,
      predicateType: sc.clauseType === "participial" ? "participle" : "secondary",
      subjectToken: sc.subjectToken,
      objectToken: sc.objectToken,
      evidence: tokenEvidence(sc.verbToken),
      tokens: sc.tokens,
    });
  }

  if (conditionalMarkers.length > 0 || hasRelPair) {
    clauses.push({
      clauseType: "conditional_relative",
      predicateToken: stage8.predicateToken,
      predicateType: stage8.predicateType,
      subjectToken: stage8.subjectToken,
      objectToken: stage8.objectToken,
      evidence: "rule_attested",
      tokens: [...conditionalMarkers, ...relativeMarkers],
    });
  }

  const compounds = stage8.tokens
    .filter((t) => t.samasaType !== "none" && t.samasaParts.length > 0)
    .map((t) => ({
      token: t.normalized,
      samasaType: t.samasaType,
      parts: t.samasaParts,
      evidence: t.evidenceCategory,
    }));

  const sandhiSplits = stage8.tokens
    .filter((t) => t.sandhiParts.length > 1)
    .map((t) => ({
      token: t.normalized,
      parts: t.sandhiParts,
      evidence: t.evidenceCategory,
    }));

  const unresolvedRelationships = [...stage8.unresolvedQuestions];
  if (stage8.anvayaUncertain) {
    unresolvedRelationships.push("Anvaya word order has competing alternatives");
  }
  for (const pr of understanding.sargaContext.pronounResolutions) {
    if (pr.status !== "resolved_unambiguous") {
      unresolvedRelationships.push(`Pronoun "${pr.pronoun}" ${pr.status}`);
    }
  }

  let ruleAttestedTokens = 0;
  let learnedPredictionTokens = 0;
  let humanVerifiedTokens = 0;
  let unresolvedTokens = 0;
  for (const t of stage8.tokens) {
    if (t.evidenceCategory === "rule_attested") ruleAttestedTokens++;
    else if (t.evidenceCategory === "learned_prediction") learnedPredictionTokens++;
    else if (t.evidenceCategory === "human_verified") humanVerifiedTokens++;
    else unresolvedTokens++;
  }

  const semantic: Stage9SemanticRepresentation = {
    coordinate: stage8.coordinate,
    kaanda: stage8.kaanda,
    sarga: stage8.sarga,
    shloka: stage8.shloka,
    split,
    sourceSanskrit: stage8.sourceSanskrit,
    participants: {
      agentOrSubject: { token: stage8.subjectToken, evidence: tokenEvidence(stage8.subjectToken) },
      object: { token: stage8.objectToken, evidence: tokenEvidence(stage8.objectToken) },
      recipient: {
        token: understanding.mainSentence.recipient.token,
        evidence: tokenEvidence(understanding.mainSentence.recipient.token),
      },
      instrument: {
        token: understanding.mainSentence.instrument.token,
        evidence: tokenEvidence(understanding.mainSentence.instrument.token),
      },
      ablative: {
        token: understanding.mainSentence.ablative.token,
        evidence: tokenEvidence(understanding.mainSentence.ablative.token),
      },
      location: {
        token: understanding.mainSentence.location.token,
        evidence: tokenEvidence(understanding.mainSentence.location.token),
      },
      vocatives: understanding.mainSentence.vocatives,
      genitives: understanding.mainSentence.genitives,
    },
    actionsAndStates: {
      mainPredicate: {
        token: stage8.predicateToken,
        predicateType: stage8.predicateType,
        dhatu: predTok?.dhatu || understanding.mainSentence.mainVerb.dhatu || null,
        lakara: predTok?.lakara || understanding.mainSentence.mainVerb.lakara || null,
        person: predTok?.person || understanding.mainSentence.mainVerb.person || null,
        number: predTok?.number || understanding.mainSentence.mainVerb.number || null,
        evidence: stage8.predicateType === "unresolved" ? "unresolved" : tokenEvidence(stage8.predicateToken),
      },
      subjectPredicateAgreement: understanding.mainSentence.subjectVerbAgreement,
      secondaryActions: understanding.secondaryClauses
        .map((c) => c.verbToken)
        .filter((v): v is string => Boolean(v)),
    },
    modifiersAndRelationships: {
      compounds,
      sandhiSplits,
      similes: understanding.similes,
    },
    negationAndConditions: {
      negated: understanding.mainSentence.negated || negationMarkers.length > 0,
      negationMarkers,
      hasCondition: conditionalMarkers.length > 0,
      conditionalMarkers,
      hasRelativeCorrelative: hasRelPair,
      relativeMarkers,
    },
    clauses,
    anvaya: understanding.anvaya,
    sargaContext: understanding.sargaContext,
    unresolvedRelationships,
    evidenceSummary: {
      ruleAttestedTokens,
      learnedPredictionTokens,
      humanVerifiedTokens,
      unresolvedTokens,
      overallConfidence: understanding.evidenceSummary.overallConfidence,
      humanVerifiedReferenceUsed: stage8.humanVerifiedReferenceUsed,
    },
  };

  return { stage8, semantic };
}
