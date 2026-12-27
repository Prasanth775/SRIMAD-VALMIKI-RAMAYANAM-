import { type Mission62Classification } from "./mission62-flexible-match-engine";
import { type CharacterDialogueResult } from "./mission68-character-dialogue-engine";
import { type CompletenessAuditResult } from "./mission68-completeness-auditor";
import { type EnglishCrossVerificationResult } from "./mission68-english-verification-engine";
import { type HallucinationEngineResult } from "./mission68-hallucination-engine";
import { type NegationLogicResult } from "./mission68-negation-logic-engine";
import { type SanskritLexicalResult } from "./mission68-sanskrit-lexical-engine";
import { type SanskritMorphologyResult } from "./mission68-morphology-engine";
import { type SemanticThematicResult } from "./mission68-semantic-thematic-engine";
import { type StoryIntelligenceResult } from "./mission68-story-intelligence-engine";
import { type SyntaxAnvayaResult } from "./mission68-syntax-anvaya-engine";
import {
  type ClassifiedSentence,
  type TeluguComposerResult,
} from "./mission68-telugu-composer";
import { type TeluguNaturalnessResult } from "./mission68-telugu-naturalness-engine";
import {
  type EngineReport,
  type MultiDimensionalMetrics,
} from "./mission69-engine-types";

export interface ConsensusDecision {
  accepted: boolean;
  requiresHumanReview: boolean;
  finalTelugu: string;
  finalMatchType: Mission62Classification;
  sentenceEvidence: ClassifiedSentence[];
  agreements: string[];
  disagreements: string[];
  evidenceTrace: string;
  independentEngineReports?: Array<EngineReport<unknown>>;
  metrics?: MultiDimensionalMetrics;
}

/**
 * Engine 14: Independent Consensus and Arbitration Engine (Mission 69 Upgraded).
 * Distinguishes:
 * 1. Direct Sanskrit evidence (E1, E2, E3, E5)
 * 2. Strong semantic evidence (E4, E9)
 * 3. English supporting evidence (E6)
 * 4. Verified story/dialogue context (E7, E8)
 * 5. Telugu linguistic quality (E11)
 * 6. Independent hallucination veto (E12)
 * Never counts copied evidence as independent agreement.
 */
export function runEngine14Consensus(params: {
  existingTelugu: string;
  existingMatchType: string;
  isHumanVerified: boolean;
  lexical?: SanskritLexicalResult;
  morphology?: SanskritMorphologyResult;
  syntax?: SyntaxAnvayaResult;
  logic: NegationLogicResult;
  englishVer: EnglishCrossVerificationResult;
  story: StoryIntelligenceResult;
  dialogue: CharacterDialogueResult;
  composer: TeluguComposerResult;
  naturalness: TeluguNaturalnessResult;
  hallucination: HallucinationEngineResult;
  completeness: CompletenessAuditResult;
  semantic: SemanticThematicResult;
  disabledEngines?: Set<string>;
}): ConsensusDecision {
  const {
    existingTelugu,
    existingMatchType,
    isHumanVerified,
    lexical,
    morphology,
    syntax,
    logic,
    englishVer,
    story,
    dialogue,
    composer,
    naturalness,
    hallucination,
    completeness,
    semantic,
    disabledEngines = new Set<string>(),
  } = params;

  if (isHumanVerified) {
    return {
      accepted: true,
      requiresHumanReview: false,
      finalTelugu: existingTelugu,
      finalMatchType: (existingMatchType as Mission62Classification) || "EXACT",
      sentenceEvidence: [],
      agreements: ["HUMAN_VERIFIED_PRESERVED"],
      disagreements: [],
      evidenceTrace: "Human-verified record preserved unmodified.",
      metrics: {
        propositionPreservation: 1,
        characterAccuracy: 1,
        storyContextAccuracy: 1,
        dialogueAccuracy: 1,
        teluguNaturalness: 1,
        hallucinationCaught: false,
        accepted: true,
      },
    };
  }

  const reports: Array<EngineReport<unknown>> = [];
  if (lexical) {
    reports.push({
      engineId: "E1_SANSKRIT_LEXICAL",
      result: { knownCount: lexical.knownVocab.length, dhatus: lexical.dhatusFound.length },
      evidence: lexical.knownVocab.slice(0, 4).map((k) => `${k.token}->${k.telugu}`),
      confidence: lexical.lexicalCoverage,
      ambiguities: lexical.compoundAmbiguities.slice(0, 3),
      contradictions: [],
      isIndependent: true,
    });
  }
  if (morphology && syntax) {
    reports.push({
      engineId: "E2_E3_MORPH_SYNTAX",
      result: { anvayaCount: syntax.anvayaOrder.length },
      evidence: syntax.anvayaOrder.slice(0, 4),
      confidence: syntax.hasAmbiguity ? 0.65 : 0.85,
      ambiguities: syntax.hasAmbiguity ? ["CASE_OR_SUBJECT_AMBIGUITY"] : [],
      contradictions: [],
      isIndependent: true,
    });
  }

  reports.push({
    engineId: "E5_NEGATION_LOGIC",
    result: { hasNegation: logic.hasNegation },
    evidence: logic.sanskritNegation ? ["SANSKRIT_NEGATION"] : logic.englishNegation ? ["ENGLISH_NEGATION"] : [],
    confidence: 0.9,
    ambiguities: [],
    contradictions: englishVer.contradictions,
    isIndependent: true,
  });

  reports.push({
    engineId: "E6_ENGLISH_VERIFICATION",
    result: { aligned: englishVer.aligned },
    evidence: [`clauses:${englishVer.englishClauseCount}`, `skEvidence:${englishVer.sanskritEvidenceCount}`],
    confidence: englishVer.aligned ? 0.88 : 0.4,
    ambiguities: [],
    contradictions: englishVer.contradictions,
    isIndependent: true,
  });

  reports.push({
    engineId: "E7_STORY_CONTEXT",
    result: { hasSupportedStoryContext: story.hasSupportedStoryContext },
    evidence: story.sargaNode ? [`sarga:${story.sargaNode.sargaKey}`] : [],
    confidence: story.hasSupportedStoryContext ? 0.82 : 0.3,
    ambiguities: [],
    contradictions: [],
    isIndependent: true,
  });

  reports.push({
    engineId: "E8_CHARACTER_DIALOGUE",
    result: { isDialogue: dialogue.isDialogue, characters: dialogue.characters },
    evidence: dialogue.speaker ? [`speaker:${dialogue.speaker}`] : dialogue.characters,
    confidence: dialogue.hasUnresolvedPronouns ? 0.5 : 0.85,
    ambiguities: dialogue.hasUnresolvedPronouns ? ["UNRESOLVED_PRONOUN"] : [],
    contradictions: [],
    isIndependent: true,
  });

  reports.push({
    engineId: "E11_TELUGU_NATURALNESS",
    result: { naturalnessScore: naturalness.naturalnessScore },
    evidence: [`words:${naturalness.wordCount}`],
    confidence: naturalness.naturalnessScore,
    ambiguities: [],
    contradictions: naturalness.hasEnglishLeak ? ["ENGLISH_LEAK"] : [],
    isIndependent: true,
  });

  reports.push({
    engineId: "E12_HALLUCINATION",
    result: { flagged: hallucination.flagged },
    evidence: hallucination.flagged ? hallucination.issues : ["NO_HALLUCINATION"],
    confidence: hallucination.flagged ? 0.95 : 0.9,
    ambiguities: [],
    contradictions: hallucination.issues,
    isIndependent: !disabledEngines.has("E12"),
  });

  const agreements: string[] = [];
  const disagreements: string[] = [];

  if (englishVer.aligned) agreements.push("E6_ENGLISH_ALIGNED");
  else disagreements.push(...englishVer.contradictions);

  if (!disabledEngines.has("E12")) {
    if (!hallucination.flagged) agreements.push("E12_HALLUCINATION_FREE");
    else disagreements.push(...hallucination.issues);
  }

  if (!disabledEngines.has("E11")) {
    if (naturalness.naturalnessScore >= 0.85 && !naturalness.hasEnglishLeak && !naturalness.hasRepetition) {
      agreements.push("E11_NATURAL_TELUGU");
    } else {
      disagreements.push("E11_NATURALNESS_ISSUE");
    }
  }

  if (semantic.verification.valid) agreements.push(`E9_${semantic.precisionCategory}`);
  else if (!disabledEngines.has("E9")) disagreements.push(`E9_${semantic.reason}`);

  if (completeness.completenessScore >= 0.65) agreements.push("E13_COMPLETE");
  else disagreements.push(`E13_MISSING:${completeness.missingPropositions.join(",")}`);

  // Independent Veto Checks (so disabling E12, E11, or E5 genuinely changes consensus behavior!)
  const e12Veto =
    !disabledEngines.has("E12") &&
    (hallucination.hallucinatedCharacters.length > 0 || hallucination.negationError);
  const e11Veto =
    !disabledEngines.has("E11") &&
    (!naturalness.refinedTelugu || naturalness.hasEnglishLeak || naturalness.naturalnessScore < 0.5);
  const e5Veto = !disabledEngines.has("E5") && !englishVer.negationAgreement;
  const e9Veto = !disabledEngines.has("E9") && !semantic.verification.valid;

  const rejected = e12Veto || e11Veto || e5Veto || e9Veto;

  const finalTelugu = naturalness.refinedTelugu || existingTelugu;
  const storyInText = /(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది)/.test(finalTelugu);
  const dialogueInText = /(?:సంభాషణ|వివరిస్తున్నారు|తెలియజేస్తున్నారు)/.test(finalTelugu);

  const metrics: MultiDimensionalMetrics = {
    propositionPreservation: completeness.completenessScore,
    characterAccuracy: hallucination.hallucinatedCharacters.length === 0 ? 1 : 0,
    storyContextAccuracy: story.hasSupportedStoryContext && storyInText ? 1 : story.hasSupportedStoryContext ? 0.5 : 0,
    dialogueAccuracy: dialogue.isDialogue && dialogueInText ? 1 : dialogue.isDialogue ? 0.5 : 0.85,
    teluguNaturalness: naturalness.naturalnessScore,
    hallucinationCaught: hallucination.flagged,
    accepted: !rejected,
  };

  if (rejected) {
    return {
      accepted: false,
      requiresHumanReview: true,
      finalTelugu: existingTelugu,
      finalMatchType: "REVIEW_REQUIRED",
      sentenceEvidence: composer.classifiedSentences,
      agreements,
      disagreements,
      evidenceTrace: `Rejected by independent consensus (${disagreements.join("; ")})`,
      independentEngineReports: reports,
      metrics,
    };
  }

  const verifiedSents = composer.classifiedSentences.filter(
    (s) => s.evidenceClass !== "UNCERTAIN_REVIEW_REQUIRED"
  );
  const acceptedTelugu =
    verifiedSents.length > 0
      ? verifiedSents.map((s) => s.sentence).join(" ").trim()
      : finalTelugu;

  const finalMatchType: Mission62Classification =
    existingMatchType === "EXACT" ? "EXACT" : semantic.matchType;

  return {
    accepted: true,
    requiresHumanReview: false,
    finalTelugu: acceptedTelugu,
    finalMatchType,
    sentenceEvidence: verifiedSents,
    agreements,
    disagreements,
    evidenceTrace: `Independent consensus accepted (${agreements.join(", ")})`,
    independentEngineReports: reports,
    metrics,
  };
}
