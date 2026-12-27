import type { SargaSplit } from "./stage1-sanskrit-mastery";
import { createInitialSargaContext, type Stage4SargaContext } from "./stage4-contextual-engine";
import {
  understandSanskritShlokaUnified,
  type UnifiedSanskritShlokaUnderstanding,
} from "./stage5-unified-sanskrit-engine";
import type { Stage8EvidenceCategory, Stage8TrainedModel } from "./stage8-sanskrit-learning";
import {
  reconstructStage10SemanticMeaning,
  type Stage10Proposition,
  type Stage10SemanticMeaning,
} from "./stage10-semantic-meaning";
import type { Stage7ReviewRecord } from "./stage7-sanskrit-review-store";
import { resolveEnglishTokenMeaning } from "./bilingual-lexicon";

export type UnifiedVerificationStatus =
  | "COMPLETE_VERIFIED"
  | "COMPLETE_HIGH_CONFIDENCE"
  | "COMPLETE_REVIEW_REQUIRED"
  | "PARTIAL"
  | "THEMATIC"
  | "LEXICAL_FRAGMENT"
  | "INSUFFICIENT_EVIDENCE";

export interface UnifiedFullShlokaRepresentation {
  source: {
    originalSanskrit: string;
    kaanda: number;
    sarga: number;
    shloka: number;
    coordinate: string;
    split: SargaSplit;
    originalWordOrder: string[];
  };
  lexicalAnalysis: {
    wordSegmentation: string[];
    sandhiAlternatives: Array<{ token: string; parts: string[]; evidence: Stage8EvidenceCategory }>;
    samasaDecomposition: Array<{ token: string; samasaType: string; parts: string[]; evidence: Stage8EvidenceCategory }>;
    lexicalMeanings: Array<{
      word: string;
      localEnglishGloss: string | null;
      evidence: Stage8EvidenceCategory;
      verifiedByHuman: boolean;
    }>;
    unknownWords: string[];
    ambiguousWords: string[];
  };
  morphology: Array<{
    word: string;
    stem: string | null;
    dhatu: string | null;
    pos: string;
    vibhakti: number | null;
    vacana: string | null;
    lingam: string | null;
    lakara: string | null;
    purusha: string | null;
    evidence: Stage8EvidenceCategory;
    alternativeCount: number;
  }>;
  sentenceUnderstanding: {
    mainSubject: string | null;
    mainPredicate: string | null;
    predicateType: Stage10SemanticMeaning["actionsAndStates"]["mainPredicate"]["predicateType"];
    mainActionOrState: string | null;
    object: string | null;
    recipient: string | null;
    instrument: string | null;
    location: string | null;
    ablative: string | null;
    vocatives: string[];
    genitives: string[];
    secondaryClauses: Stage10Proposition[];
    participialClauses: Stage10Proposition[];
    quotedSpeech: Stage10Proposition[];
    negation: { negated: boolean; markers: string[] };
    conditionalAndRelative: {
      hasCondition: boolean;
      conditionalMarkers: string[];
      hasRelativeCorrelative: boolean;
      relativeMarkers: string[];
    };
    anvaya: { primary: string[]; alternatives: string[][]; uncertain: boolean };
  };
  semanticUnderstanding: {
    mainProposition: Stage10Proposition;
    secondaryPropositions: Stage10Proposition[];
    speaker: Stage10SemanticMeaning["speaker"];
    addressee: Stage10SemanticMeaning["addressee"];
    modifiers: Stage10SemanticMeaning["attributesAndModifiers"];
    comparisonsAndSimiles: Array<{ target: string; marker: string }>;
    contextDependencies: Stage10SemanticMeaning["contextDependencies"];
    alternativeInterpretations: Stage10SemanticMeaning["alternativeInterpretations"];
    unresolvedSemanticRelationships: string[];
  };
  evidence: {
    supportingSourceWords: string[];
    ruleAttestedCount: number;
    learnedPredictionCount: number;
    humanVerifiedCount: number;
    unresolvedCount: number;
    confidence: number;
    ambiguous: boolean;
    verificationStatus: UnifiedVerificationStatus;
    humanVerifiedReferenceUsed: boolean;
  };
}

export interface IndependentTranslationReadinessInput {
  coordinate: string;
  targetLanguage: "telugu" | "english";
  canTranslateDirectly: boolean;
  abstentionReason: string | null;
  sourceSanskrit: string;
  groundedLexicalItems: Array<{ word: string; localGloss: string | null }>;
  proposition: Stage10Proposition;
  negated: boolean;
  conditional: boolean;
  verificationStatus: UnifiedVerificationStatus;
}

export function classifyUnifiedStatus(params: {
  meaning: Stage10SemanticMeaning;
  understanding: UnifiedSanskritShlokaUnderstanding;
  hasHumanGold: boolean;
}): UnifiedVerificationStatus {
  const { meaning, understanding, hasHumanGold } = params;
  if (hasHumanGold) {
    return "COMPLETE_VERIFIED";
  }

  const totalTokens = understanding.tokens.length;
  const unresolvedTokens = understanding.tokens.filter(
    (t) => t.provenance !== "rule_attested" && !t.modelPredictedPos
  ).length;
  const knownRatio = totalTokens > 0 ? (totalTokens - unresolvedTokens) / totalTokens : 0;

  if (meaning.completenessStatus === "STRUCTURALLY_COMPLETE" && understanding.evidenceSummary.overallConfidence >= 0.75) {
    return "COMPLETE_HIGH_CONFIDENCE";
  }
  if (meaning.completenessStatus === "STRUCTURALLY_COMPLETE") {
    return "COMPLETE_REVIEW_REQUIRED";
  }
  if (meaning.mainProposition.grounded) {
    return "PARTIAL";
  }
  if (meaning.mainProposition.actionOrState || meaning.mainProposition.actor) {
    return "THEMATIC";
  }
  if (knownRatio >= 0.35) {
    return "LEXICAL_FRAGMENT";
  }
  return "INSUFFICIENT_EVIDENCE";
}

export function analyzeShlokaUnifiedFull(params: {
  kaanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  sourceSanskrit: string;
  split: SargaSplit;
  prevContext?: Stage4SargaContext;
  model: Stage8TrainedModel | null;
  goldRecords: Record<string, Stage7ReviewRecord>;
}): {
  representation: UnifiedFullShlokaRepresentation;
  nextContext: Stage4SargaContext;
} {
  const prevCtx = params.prevContext || createInitialSargaContext(params.kaanda, params.sarga);
  const { understanding, nextContext } = understandSanskritShlokaUnified({
    kaanda: params.kaanda,
    sarga: params.sarga,
    shloka: params.shloka,
    coordinate: params.coordinate,
    sourceSanskrit: params.sourceSanskrit,
    split: params.split,
    prevContext: prevCtx,
  });

  const meaning = reconstructStage10SemanticMeaning({
    understanding,
    split: params.split,
    model: params.model,
    goldRecords: params.goldRecords,
  });

  const hasHumanGold = Boolean(
    params.goldRecords[params.coordinate] &&
      params.goldRecords[params.coordinate].status === "INDEPENDENTLY_VERIFIED"
  );
  const verificationStatus = classifyUnifiedStatus({ meaning, understanding, hasHumanGold });

  const originalWordOrder = understanding.tokens.map((t) => t.surface);
  const wordSegmentation = understanding.tokens.map((t) => t.normalized);

  const sandhiAlternatives = understanding.tokens
    .filter((t) => t.sandhiParts.length > 1)
    .map((t) => ({
      token: t.normalized,
      parts: t.sandhiParts,
      evidence: (t.provenance === "rule_attested" ? "rule_attested" : "learned_prediction") as Stage8EvidenceCategory,
    }));

  const samasaDecomposition = meaning.attributesAndModifiers.compounds.map((c) => ({
    token: c.token,
    samasaType: c.samasaType,
    parts: c.parts,
    evidence: c.evidence,
  }));

  const lexicalMeanings = understanding.tokens.map((t) => {
    const gloss = resolveEnglishTokenMeaning(t.normalized, {
      stem: t.stem || t.normalized,
      pos: t.pos as any,
      vibhakti: t.vibhakti ?? undefined,
      number: t.number as any,
      dhatu: t.dhatu ?? undefined,
      confidence: t.confidence,
      rule: "unified_engine",
    });
    const ev: Stage8EvidenceCategory = hasHumanGold
      ? "human_verified"
      : t.provenance === "rule_attested"
      ? "rule_attested"
      : t.modelPredictedPos
      ? "learned_prediction"
      : "unresolved";
    return {
      word: t.normalized,
      localEnglishGloss: gloss,
      evidence: ev,
      verifiedByHuman: hasHumanGold,
    };
  });

  const unknownWords = understanding.tokens
    .filter((t) => t.provenance !== "rule_attested" && !t.modelPredictedPos)
    .map((t) => t.normalized);
  const ambiguousWords = understanding.tokens
    .filter((t) => t.alternativeCount > 1)
    .map((t) => t.normalized);

  const morphology = understanding.tokens.map((t) => ({
    word: t.normalized,
    stem: t.stem,
    dhatu: t.dhatu,
    pos: t.pos,
    vibhakti: t.vibhakti,
    vacana: t.number,
    lingam: null as string | null,
    lakara: t.lakara,
    purusha: t.person,
    evidence: (hasHumanGold
      ? "human_verified"
      : t.provenance === "rule_attested"
      ? "rule_attested"
      : t.modelPredictedPos
      ? "learned_prediction"
      : "unresolved") as Stage8EvidenceCategory,
    alternativeCount: t.alternativeCount,
  }));

  const ruleAttestedCount = understanding.tokens.filter((t) => t.provenance === "rule_attested").length;
  const learnedPredictionCount = understanding.tokens.filter(
    (t) => t.provenance !== "rule_attested" && Boolean(t.modelPredictedPos)
  ).length;
  const unresolvedCount = understanding.tokens.length - ruleAttestedCount - learnedPredictionCount;

  const representation: UnifiedFullShlokaRepresentation = {
    source: {
      originalSanskrit: params.sourceSanskrit,
      kaanda: params.kaanda,
      sarga: params.sarga,
      shloka: params.shloka,
      coordinate: params.coordinate,
      split: params.split,
      originalWordOrder,
    },
    lexicalAnalysis: {
      wordSegmentation,
      sandhiAlternatives,
      samasaDecomposition,
      lexicalMeanings,
      unknownWords,
      ambiguousWords,
    },
    morphology,
    sentenceUnderstanding: {
      mainSubject: meaning.participantsAndRoles.agentOrSubject.token,
      mainPredicate: meaning.actionsAndStates.mainPredicate.token,
      predicateType: meaning.actionsAndStates.mainPredicate.predicateType,
      mainActionOrState: meaning.mainProposition.actionOrState,
      object: meaning.participantsAndRoles.object.token,
      recipient: meaning.participantsAndRoles.recipient.token,
      instrument: meaning.participantsAndRoles.instrument.token,
      location: meaning.participantsAndRoles.location.token,
      ablative: meaning.participantsAndRoles.ablative.token,
      vocatives: meaning.participantsAndRoles.vocatives,
      genitives: meaning.participantsAndRoles.genitives,
      secondaryClauses: meaning.secondaryPropositions.filter((c) => c.predicateType === "secondary"),
      participialClauses: meaning.secondaryPropositions.filter((c) => c.predicateType === "participle"),
      quotedSpeech: understanding.secondaryClauses
        .filter((c) => c.clauseType === "quoted_iti")
        .map((c) => ({
          actor: c.subjectToken,
          actionOrState: c.verbToken,
          predicateType: "secondary" as const,
          object: c.objectToken,
          recipient: null,
          negated: false,
          conditional: false,
          grounded: Boolean(c.verbToken),
          provenance: "rule_attested" as const,
        })),
      negation: {
        negated: meaning.negationAndConditions.negated,
        markers: meaning.negationAndConditions.negationMarkers,
      },
      conditionalAndRelative: {
        hasCondition: meaning.negationAndConditions.hasCondition,
        conditionalMarkers: meaning.negationAndConditions.conditionalMarkers,
        hasRelativeCorrelative: meaning.negationAndConditions.hasRelativeCorrelative,
        relativeMarkers: meaning.negationAndConditions.relativeMarkers,
      },
      anvaya: understanding.anvaya,
    },
    semanticUnderstanding: {
      mainProposition: meaning.mainProposition,
      secondaryPropositions: meaning.secondaryPropositions,
      speaker: meaning.speaker,
      addressee: meaning.addressee,
      modifiers: meaning.attributesAndModifiers,
      comparisonsAndSimiles: meaning.attributesAndModifiers.similesAndMetaphors,
      contextDependencies: meaning.contextDependencies,
      alternativeInterpretations: meaning.alternativeInterpretations,
      unresolvedSemanticRelationships: meaning.ambiguities,
    },
    evidence: {
      supportingSourceWords: wordSegmentation,
      ruleAttestedCount,
      learnedPredictionCount,
      humanVerifiedCount: hasHumanGold ? understanding.tokens.length : 0,
      unresolvedCount,
      confidence: meaning.confidence,
      ambiguous: meaning.ambiguities.length > 0 || ambiguousWords.length > 0,
      verificationStatus,
      humanVerifiedReferenceUsed: hasHumanGold,
    },
  };

  return { representation, nextContext };
}

/**
 * Independent Telugu & English Translation Readiness Gate.
 * Neither language may be generated from the other; both derive strictly from
 * the Sanskrit semantic representation and abstain when evidence is insufficient.
 */
export function prepareIndependentTranslationInputs(
  rep: UnifiedFullShlokaRepresentation
): {
  telugu: IndependentTranslationReadinessInput;
  english: IndependentTranslationReadinessInput;
} {
  const canTranslateDirectly =
    rep.evidence.verificationStatus === "COMPLETE_VERIFIED" ||
    rep.evidence.verificationStatus === "COMPLETE_HIGH_CONFIDENCE" ||
    rep.evidence.verificationStatus === "COMPLETE_REVIEW_REQUIRED";

  const abstentionReason = canTranslateDirectly
    ? null
    : `Translation abstained or partial (${rep.evidence.verificationStatus}): insufficient verified Sanskrit evidence.`;

  const base = {
    coordinate: rep.source.coordinate,
    canTranslateDirectly,
    abstentionReason,
    sourceSanskrit: rep.source.originalSanskrit,
    groundedLexicalItems: rep.lexicalAnalysis.lexicalMeanings.map((m) => ({
      word: m.word,
      localGloss: m.localEnglishGloss,
    })),
    proposition: rep.semanticUnderstanding.mainProposition,
    negated: rep.sentenceUnderstanding.negation.negated,
    conditional: rep.sentenceUnderstanding.conditionalAndRelative.hasCondition,
    verificationStatus: rep.evidence.verificationStatus,
  };

  return {
    telugu: { ...base, targetLanguage: "telugu" },
    english: { ...base, targetLanguage: "english" },
  };
}
