import {
  analyzeEnglishLayer1,
  analyzeSanskritDeep56,
  runEngine1EnglishSemantic,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { extractLayerAMeaning } from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";

export interface ExistingExplanationAnalysis {
  wordCount: number;
  sentenceCount: number;
  uniqueSentenceCount: number;
  hasDuplicateSentences: boolean;
  isTooShort: boolean;
  isGenericOnly: boolean;
  hallucinatedCharacters: string[];
  missingComponents: string[];
  needsImprovement: boolean;
}

export interface SanskritEnglishMeaningAnalysis {
  characters: string[];
  actions: string[];
  matchedTermsTe: string[];
  primarySentencesTe: string[];
  intentionTe: string | null;
  hasNegation: boolean;
  hasComparison: boolean;
  sourceRichnessScore: number; // 0..1 based on English + Sanskrit content length
}

const GENERIC_ONLY_RX = /^(?:ఈ శ్లోకంలో|ఇందులో ఒక|కథాభాగంలో వరుస)/;

export function analyzeExistingExplanation(
  record: ShlokaInputRecord,
  registry: UnifiedKnowledgeRegistry
): ExistingExplanationAnalysis {
  const te = (record.teluguExplanation || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const sk = (record.uploadedSanskrit || "").trim();

  const wordCount = countTeluguWords(te);
  const sents = te
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const uniqueSents = new Set(sents.map((s) => s.replace(/[\s.।!?]+/g, "")));
  const hasDuplicateSentences = sents.length > 1 && uniqueSents.size < sents.length;
  const isTooShort = wordCount < 30;
  const isGenericOnly = sents.length <= 1 && GENERIC_ONLY_RX.test(te);

  const ver = verifyThreeSourceMatch(sk, en, te, registry, record.matchType);
  const missingComponents: string[] = [];

  if (record.matchType === "PENDING" || !ver.valid) {
    missingComponents.push("VALID_MEANING");
  }
  if (isTooShort) {
    missingComponents.push("MEANING_DEPTH");
  }
  if (hasDuplicateSentences) {
    missingComponents.push("DEDUPLICATION");
  }
  const e1 = runEngine1EnglishSemantic(en);
  if (e1.characters.length > 0 && ver.hallucinatedCharacters.length > 0) {
    missingComponents.push("CHARACTER_ACCURACY");
  }
  if (e1.hasNegation && !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే)/.test(te)) {
    missingComponents.push("NEGATION");
  }
  if (!/(?:కాండ|సర్గ|కథా|సందర్భం|సంభాషణ|ఘట్టం|వృత్తాంతం)/.test(te)) {
    missingComponents.push("STORY_CONTEXT");
  }

  const needsImprovement =
    record.matchType === "PENDING" ||
    !ver.valid ||
    hasDuplicateSentences ||
    wordCount < 35 ||
    (record.matchType === "PARTIAL" && wordCount < 50) ||
    (missingComponents.includes("STORY_CONTEXT") && wordCount < 50);

  return {
    wordCount,
    sentenceCount: sents.length,
    uniqueSentenceCount: uniqueSents.size,
    hasDuplicateSentences,
    isTooShort,
    isGenericOnly,
    hallucinatedCharacters: ver.hallucinatedCharacters,
    missingComponents,
    needsImprovement,
  };
}

export function analyzeSanskritEnglishMeaning(
  record: ShlokaInputRecord,
  _graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): SanskritEnglishMeaningAnalysis {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();

  const layerA = extractLayerAMeaning(sk, en, registry);
  const l1 = analyzeEnglishLayer1(en);
  const skDeep = analyzeSanskritDeep56(sk, registry);

  let intentionTe: string | null = null;
  if (/\b(?:in order to|so that|for the sake of|therefore|thus|then do|should be done)\b/i.test(en)) {
    intentionTe = "ఈ మాట తదుపరి కర్తవ్యాన్ని మరియు సరైన నిర్ణయాన్ని సూచించే ఉద్దేశంతో చెప్పబడింది.";
  } else if (/\b(?:because|since|as he thought|thinking that)\b/i.test(en)) {
    intentionTe = "ఈ పరిస్థితికి గల స్పష్టమైన కారణం మరియు ఆలోచన ఇందులో వివరించబడ్డాయి.";
  } else if (/\b(?:asked|enquired|tell me|who in this world)\b/i.test(en)) {
    intentionTe = "సత్యమైన విషయాన్ని తెలుసుకోవాలనే ఆసక్తితో ఈ ప్రశ్న అడగబడింది.";
  }

  const hasComparison = /\b(?:like|as|resembles|similar)\b|इव|यथा|सदृश/i.test(`${en} ${sk}`);
  const enWordsCount = en.split(/\s+/).filter(Boolean).length;
  const sourceRichnessScore = Number(
    Math.min(1, (enWordsCount / 22 + skDeep.skTeMatched.length / 4) / 2).toFixed(3)
  );

  return {
    characters: layerA.characters,
    actions: layerA.actions,
    matchedTermsTe: layerA.matchedTermsTe,
    primarySentencesTe: layerA.primarySentencesTe,
    intentionTe,
    hasNegation: l1.hasNegation,
    hasComparison,
    sourceRichnessScore,
  };
}
