import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { runEngine1SanskritLexical } from "./mission68-sanskrit-lexical-engine";
import { runEngine2Morphology } from "./mission68-morphology-engine";
import { runEngine3SyntaxAnvaya } from "./mission68-syntax-anvaya-engine";
import { runEngine4Proposition } from "./mission68-proposition-engine";
import { runEngine5NegationLogic } from "./mission68-negation-logic-engine";
import { runEngine6EnglishVerification } from "./mission68-english-verification-engine";
import { runEngine7StoryIntelligence } from "./mission68-story-intelligence-engine";
import { runEngine8CharacterDialogue } from "./mission68-character-dialogue-engine";
import { runEngine9SemanticThematic } from "./mission68-semantic-thematic-engine";
import { runEngine10TeluguComposer } from "./mission68-telugu-composer";
import { runEngine11TeluguNaturalness } from "./mission68-telugu-naturalness-engine";
import { runEngine12Hallucination } from "./mission68-hallucination-engine";
import { runEngine13Completeness } from "./mission68-completeness-auditor";
import {
  runEngine14Consensus,
  type ConsensusDecision,
} from "./mission68-consensus-engine";

export interface OrchestratorOptions {
  disabledEngines?: Set<string>;
  preferExistingValid?: boolean;
}

export interface OrchestratorResult {
  coordinate: string;
  consensus: ConsensusDecision;
  enginesExecuted: string[];
}

export function orchestrateMission68(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  isHumanVerified: boolean,
  options: OrchestratorOptions = {}
): OrchestratorResult {
  const disabled = options.disabledEngines || new Set<string>();
  const existingTe = (record.teluguExplanation || "").trim();
  const existingMt = (record.matchType || "PENDING") as string;

  if (isHumanVerified) {
    return {
      coordinate: record.coordinate,
      consensus: runEngine14Consensus({
        existingTelugu: existingTe,
        existingMatchType: existingMt,
        isHumanVerified: true,
        logic: {
          hasNegation: false,
          sanskritNegation: false,
          englishNegation: false,
          hasPermissionOrProhibition: false,
          hasRequestOrCommand: false,
          hasCondition: false,
          hasComparison: false,
          hasCauseEffect: false,
          hasContrastOrEmphasis: false,
        },
        englishVer: { aligned: true, negationAgreement: true, englishClauseCount: 1, sanskritEvidenceCount: 1, contradictions: [] },
        story: { sargaNode: null, prevCoord: null, nextCoord: null, storySentenceTe: null, hasSupportedStoryContext: false },
        dialogue: { isDialogue: false, speaker: null, listener: null, conversationSentenceTe: null, characters: [], hasUnresolvedPronouns: false },
        composer: { candidateTelugu: existingTe, classifiedSentences: [] },
        naturalness: { refinedTelugu: existingTe, wordCount: 0, hasEnglishLeak: false, hasRepetition: false, naturalnessScore: 1 },
        hallucination: { coordinate: record.coordinate, flagged: false, hallucinatedCharacters: [], issues: [], negationError: false },
        completeness: { completenessScore: 1, wordCount: 0, missingPropositions: [], isOverlyGeneric: false, hasRedundantSentences: false, needsImprovement: false },
        semantic: { precisionCategory: "DIRECT_MEANING", matchType: "EXACT", verification: { classification: "EXACT", valid: true, supportScore: 1, unsupportedRatio: 0, sentenceSupportRatio: 1, matchedConcepts: [], hallucinatedCharacters: [], reasons: [] }, reason: "HUMAN_VERIFIED" },
      }),
      enginesExecuted: ["E14_CONSENSUS"],
    };
  }

  const enginesExecuted: string[] = [];

  const lexical = runEngine1SanskritLexical(record.uploadedSanskrit || "", registry);
  enginesExecuted.push("E1_LEXICAL");

  const morphology = runEngine2Morphology(lexical);
  enginesExecuted.push("E2_MORPHOLOGY");

  const syntax = runEngine3SyntaxAnvaya(lexical, morphology);
  enginesExecuted.push("E3_SYNTAX_ANVAYA");

  const props = runEngine4Proposition(record, graph, registry);
  enginesExecuted.push("E4_PROPOSITION");

  const logic = runEngine5NegationLogic(record, props);
  enginesExecuted.push("E5_NEGATION_LOGIC");

  const englishVer = runEngine6EnglishVerification(record, lexical, logic);
  enginesExecuted.push("E6_ENGLISH_VERIFICATION");

  const story = disabled.has("E7")
    ? { sargaNode: null, prevCoord: null, nextCoord: null, storySentenceTe: null, hasSupportedStoryContext: false }
    : runEngine7StoryIntelligence(record, graph);
  if (!disabled.has("E7")) enginesExecuted.push("E7_STORY");

  const dialogue = disabled.has("E8")
    ? { isDialogue: false, speaker: null, listener: null, conversationSentenceTe: null, characters: props.characters, hasUnresolvedPronouns: false }
    : runEngine8CharacterDialogue(record, props, graph);
  if (!disabled.has("E8")) enginesExecuted.push("E8_DIALOGUE");

  const composer = runEngine10TeluguComposer(
    record,
    props,
    story,
    dialogue,
    graph,
    registry,
    options.preferExistingValid && existingMt !== "PENDING" ? existingTe : undefined
  );
  enginesExecuted.push("E10_COMPOSER");

  const naturalness = disabled.has("E11")
    ? { refinedTelugu: composer.candidateTelugu, wordCount: 0, hasEnglishLeak: false, hasRepetition: false, naturalnessScore: 0.85 }
    : runEngine11TeluguNaturalness(composer.candidateTelugu);
  if (!disabled.has("E11")) enginesExecuted.push("E11_NATURALNESS");

  const hallucination = disabled.has("E12")
    ? { coordinate: record.coordinate, flagged: false, hallucinatedCharacters: [], issues: [], negationError: false }
    : runEngine12Hallucination(record, naturalness.refinedTelugu, props, registry);
  if (!disabled.has("E12")) enginesExecuted.push("E12_HALLUCINATION");

  const completeness = runEngine13Completeness(record, naturalness.refinedTelugu, props, registry);
  enginesExecuted.push("E13_COMPLETENESS");

  const semantic = runEngine9SemanticThematic(record, naturalness.refinedTelugu, props, registry);
  enginesExecuted.push("E9_SEMANTIC_THEMATIC");

  let consensus = runEngine14Consensus({
    existingTelugu: existingTe,
    existingMatchType: existingMt,
    isHumanVerified: false,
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
    disabledEngines: disabled,
  });

  // If story/dialogue context caused a character/support conflict, arbitrate using direct shloka meaning alone
  if (consensus.requiresHumanReview && (story.hasSupportedStoryContext || dialogue.isDialogue)) {
    const noStory = { ...story, storySentenceTe: null, hasSupportedStoryContext: false };
    const noDialogue = { ...dialogue, isDialogue: false, conversationSentenceTe: null };
    const primaryComposer = runEngine10TeluguComposer(
      record,
      props,
      noStory,
      noDialogue,
      graph,
      registry,
      options.preferExistingValid && existingMt !== "PENDING" ? existingTe : undefined
    );
    const primaryOnlyText = primaryComposer.classifiedSentences
      .filter((s) => s.evidenceClass === "DIRECT_SANSKRIT_MEANING" || s.evidenceClass === "SUPPORTED_SEMANTIC_PARAPHRASE")
      .map((s) => s.sentence)
      .join(" ")
      .trim();
    if (primaryOnlyText) {
      const pNat = runEngine11TeluguNaturalness(primaryOnlyText);
      const pHall = runEngine12Hallucination(record, pNat.refinedTelugu, props, registry);
      const pComp = runEngine13Completeness(record, pNat.refinedTelugu, props, registry);
      const pSem = runEngine9SemanticThematic(record, pNat.refinedTelugu, props, registry);
      const primaryConsensus = runEngine14Consensus({
        existingTelugu: existingTe,
        existingMatchType: existingMt,
        isHumanVerified: false,
        lexical,
        morphology,
        syntax,
        logic,
        englishVer,
        story: noStory,
        dialogue: noDialogue,
        composer: {
          candidateTelugu: pNat.refinedTelugu,
          classifiedSentences: primaryComposer.classifiedSentences.filter(
            (s) => s.evidenceClass === "DIRECT_SANSKRIT_MEANING" || s.evidenceClass === "SUPPORTED_SEMANTIC_PARAPHRASE"
          ),
        },
        naturalness: pNat,
        hallucination: pHall,
        completeness: pComp,
        semantic: pSem,
        disabledEngines: disabled,
      });
      if (primaryConsensus.accepted) {
        consensus = primaryConsensus;
      }
    }
  }
  enginesExecuted.push("E14_CONSENSUS");

  return {
    coordinate: record.coordinate,
    consensus,
    enginesExecuted,
  };
}
