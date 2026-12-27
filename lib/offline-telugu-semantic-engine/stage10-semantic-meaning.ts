import type { SargaSplit } from "./stage1-sanskrit-mastery";
import type { UnifiedSanskritShlokaUnderstanding } from "./stage5-unified-sanskrit-engine";
import type { Stage8EvidenceCategory, Stage8TrainedModel } from "./stage8-sanskrit-learning";
import { buildStage9SemanticRepresentation, type Stage9SemanticRepresentation } from "./stage9-sentence-understanding";
import type { Stage7ReviewRecord } from "./stage7-sanskrit-review-store";

export interface Stage10Proposition {
  actor: string | null;
  actionOrState: string | null;
  predicateType: Stage9SemanticRepresentation["actionsAndStates"]["mainPredicate"]["predicateType"] | "participle" | "secondary";
  object: string | null;
  recipient: string | null;
  negated: boolean;
  conditional: boolean;
  grounded: boolean;
  provenance: Stage8EvidenceCategory;
}

export interface Stage10SemanticMeaning {
  coordinate: string;
  kaanda: number;
  sarga: number;
  shloka: number;
  split: SargaSplit;
  sourceSanskrit: string;
  speaker: { name: string | null; provenance: "rule_attested" | "context_inferred" | "unresolved" };
  addressee: { name: string | null; provenance: "rule_attested" | "context_inferred" | "unresolved" };
  mainProposition: Stage10Proposition;
  secondaryPropositions: Stage10Proposition[];
  participantsAndRoles: Stage9SemanticRepresentation["participants"];
  actionsAndStates: Stage9SemanticRepresentation["actionsAndStates"];
  attributesAndModifiers: {
    genitives: string[];
    compounds: Stage9SemanticRepresentation["modifiersAndRelationships"]["compounds"];
    similesAndMetaphors: Stage9SemanticRepresentation["modifiersAndRelationships"]["similes"];
  };
  negationAndConditions: Stage9SemanticRepresentation["negationAndConditions"];
  contextDependencies: {
    dialogueBoundary: Stage9SemanticRepresentation["sargaContext"]["dialogueBoundary"];
    pronounResolutions: Stage9SemanticRepresentation["sargaContext"]["pronounResolutions"];
    crossShlokaContinuity: Stage9SemanticRepresentation["sargaContext"]["crossShlokaContinuity"];
    dependsOnSargaContext: boolean;
  };
  alternativeInterpretations: {
    anvayaAlternatives: string[][];
    alternativeParses: UnifiedSanskritShlokaUnderstanding["alternativeParses"];
  };
  ambiguities: string[];
  completenessStatus: "STRUCTURALLY_COMPLETE" | "PARTIAL_PROPOSITION" | "INSUFFICIENT_EVIDENCE";
  confidence: number;
  humanVerifiedReferenceUsed: boolean;
}

export function reconstructStage10SemanticMeaning(params: {
  understanding: UnifiedSanskritShlokaUnderstanding;
  split: SargaSplit;
  model: Stage8TrainedModel | null;
  goldRecords: Record<string, Stage7ReviewRecord>;
}): Stage10SemanticMeaning {
  const { understanding, split, model, goldRecords } = params;
  const { semantic } = buildStage9SemanticRepresentation({ understanding, split, model, goldRecords });

  const speakerName = semantic.sargaContext.speakerDetected || null;
  const speakerProv: Stage10SemanticMeaning["speaker"]["provenance"] = speakerName
    ? "context_inferred"
    : "unresolved";

  const vocativeAddressee = semantic.participants.vocatives[0] || null;
  const addresseeName = vocativeAddressee || semantic.sargaContext.listenerDetected || null;
  const addresseeProv: Stage10SemanticMeaning["addressee"]["provenance"] = vocativeAddressee
    ? "rule_attested"
    : semantic.sargaContext.listenerDetected
    ? "context_inferred"
    : "unresolved";

  const mainActor = semantic.participants.agentOrSubject.token;
  const mainAction = semantic.actionsAndStates.mainPredicate.token;
  const mainPredType = semantic.actionsAndStates.mainPredicate.predicateType;
  const mainGrounded = Boolean(mainActor && mainAction && mainPredType !== "unresolved");

  const mainProposition: Stage10Proposition = {
    actor: mainActor,
    actionOrState: mainAction,
    predicateType: mainPredType,
    object: semantic.participants.object.token,
    recipient: semantic.participants.recipient.token,
    negated: semantic.negationAndConditions.negated,
    conditional: semantic.negationAndConditions.hasCondition,
    grounded: mainGrounded,
    provenance: semantic.actionsAndStates.mainPredicate.evidence,
  };

  const secondaryPropositions: Stage10Proposition[] = semantic.clauses
    .filter((c) => c.clauseType !== "main")
    .map((c) => ({
      actor: c.subjectToken,
      actionOrState: c.predicateToken,
      predicateType: c.predicateType,
      object: c.objectToken,
      recipient: null,
      negated: false,
      conditional: c.clauseType === "conditional_relative",
      grounded: Boolean(c.predicateToken),
      provenance: c.evidence,
    }));

  const dependsOnSargaContext = Boolean(
    semantic.sargaContext.pronounResolutions.length > 0 ||
      semantic.sargaContext.crossShlokaContinuity.type !== "none" ||
      speakerName ||
      semantic.sargaContext.listenerDetected
  );

  const ambiguities = [...semantic.unresolvedRelationships];
  if (!mainActor) ambiguities.push("Missing actor/subject in main proposition");
  if (!mainAction || mainPredType === "unresolved") ambiguities.push("Missing or unresolved main action/state");

  let completenessStatus: Stage10SemanticMeaning["completenessStatus"] = "INSUFFICIENT_EVIDENCE";
  if (mainGrounded && !semantic.anvaya.uncertain && semantic.evidenceSummary.unresolvedTokens === 0) {
    completenessStatus = "STRUCTURALLY_COMPLETE";
  } else if (mainGrounded || mainAction || mainActor) {
    completenessStatus = "PARTIAL_PROPOSITION";
  }

  return {
    coordinate: semantic.coordinate,
    kaanda: semantic.kaanda,
    sarga: semantic.sarga,
    shloka: semantic.shloka,
    split,
    sourceSanskrit: semantic.sourceSanskrit,
    speaker: { name: speakerName, provenance: speakerProv },
    addressee: { name: addresseeName, provenance: addresseeProv },
    mainProposition,
    secondaryPropositions,
    participantsAndRoles: semantic.participants,
    actionsAndStates: semantic.actionsAndStates,
    attributesAndModifiers: {
      genitives: semantic.participants.genitives,
      compounds: semantic.modifiersAndRelationships.compounds,
      similesAndMetaphors: semantic.modifiersAndRelationships.similes,
    },
    negationAndConditions: semantic.negationAndConditions,
    contextDependencies: {
      dialogueBoundary: semantic.sargaContext.dialogueBoundary,
      pronounResolutions: semantic.sargaContext.pronounResolutions,
      crossShlokaContinuity: semantic.sargaContext.crossShlokaContinuity,
      dependsOnSargaContext,
    },
    alternativeInterpretations: {
      anvayaAlternatives: semantic.anvaya.alternatives,
      alternativeParses: understanding.alternativeParses,
    },
    ambiguities,
    completenessStatus,
    confidence: semantic.evidenceSummary.overallConfidence,
    humanVerifiedReferenceUsed: semantic.evidenceSummary.humanVerifiedReferenceUsed,
  };
}
