import type { LayeredShlokaMeaning } from "./meaning-reconstruction";
import type { PadachhedaResult } from "./padachheda";
import type { ShlokaTatparyaRecord } from "../tatparya/tatparya-store";
import {
  sanitizeGlossForNaturalText,
  type GraphGlossEntry,
  type ProcessedMeaningEntry,
  type SargaRunningContext,
} from "./semantic-meaning-engine";

export type StoryTranslationStatus =
  | "VERIFIED"
  | "NEEDS_REVIEW"
  | "GENERATED_DRAFT"
  | "INSUFFICIENT_EVIDENCE";

export interface EnglishStoryTranslationResult {
  translation: string;
  status: StoryTranslationStatus;
  confidence: number;
  usedSargaContext: boolean;
  evidenceSources: string[];
}

const EN_STOP_GLOSSES = new Set([
  "and", "or", "also", "even", "indeed", "reportedly", "surely", "then", "thereafter",
  "now", "thus", "so", "verily", "here", "there", "he", "she", "it", "they", "we",
  "i", "you", "him", "her", "his", "my", "your", "their", "of him", "by him", "of me",
  "that", "this", "these", "those", "all", "as", "just as", "towards", "from", "with",
  "in", "on", "at", "by", "for", "to", "what", "who", "whom", "whose", "which",
  "where", "when", "why", "how", "if", "but", "yet", "still", "shall", "will", "was", "were", "is", "are",
  "be", "became", "having", "spoke", "said", "asked", "went", "came", "words",
  "speech", "statement", "like", "alone", "again", "at that time", "they spoke",
]);

const EN_INTERROGATIVES = new Set([
  "कः", "का", "किम्", "कथम्", "कुतः", "कदा", "क्व", "किमर्थम्", "कोन्वस्मिन्", "कस्य", "केन", "कस्मात्",
]);

function isSubstantiveEn(gloss: string): boolean {
  if (!gloss) return false;
  const lower = gloss.toLowerCase().trim();
  if (EN_STOP_GLOSSES.has(lower)) return false;
  if (/^(of |by |to |from |in |with |having )/.test(lower)) return false;
  return lower.length >= 3;
}

function joinNaturalListEn(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export function generateEnglishStoryTranslation(params: {
  padachheda: PadachhedaResult;
  layered: LayeredShlokaMeaning;
  existingEn: ShlokaTatparyaRecord;
  processedEn?: ProcessedMeaningEntry | null;
  authoringEn?: string | null;
  sargaContext?: SargaRunningContext | null;
  graphGlosses?: Map<string, GraphGlossEntry>;
}): EnglishStoryTranslationResult {
  const {
    padachheda,
    layered,
    existingEn,
    processedEn = null,
    authoringEn = null,
    sargaContext = null,
    graphGlosses,
  } = params;

  const sources: string[] = [];

  if (existingEn.status === "VERIFIED" && existingEn.tatparya) {
    sources.push(existingEn.source);
    return {
      translation: existingEn.tatparya,
      status: "VERIFIED",
      confidence: 1.0,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }
  if (authoringEn) {
    sources.push("authoring_shlokaMeaning_en");
    return {
      translation: authoringEn,
      status: "VERIFIED",
      confidence: 0.99,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }
  if (processedEn?.meaning) {
    sources.push(processedEn.source);
    return {
      translation: processedEn.meaning,
      status: "VERIFIED",
      confidence: 0.98,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }
  if (existingEn.status === "NEEDS_REVIEW" && existingEn.tatparya) {
    sources.push(existingEn.source);
    return {
      translation: existingEn.tatparya,
      status: "NEEDS_REVIEW",
      confidence: 0.85,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }

  // Story-style composition from verified lexical + grammatical + Sarga context evidence
  const literalByTok = new Map<string, string>();
  for (const w of layered.layers.literalWordMeanings) {
    const clean = sanitizeGlossForNaturalText(w.en);
    if (clean) literalByTok.set(w.token, clean);
  }

  const tokenEnMap = new Map<string, string>();
  const concepts: string[] = [];
  const seen = new Set<string>();

  for (const tok of padachheda.tokenAnalyses) {
    const norm = tok.normalizedToken;
    const g = graphGlosses?.get(norm);
    const clean = sanitizeGlossForNaturalText(tok.englishMeaning || literalByTok.get(norm) || g?.en);
    if (clean) {
      tokenEnMap.set(norm, clean);
      if (tok.meaningSource) sources.push(tok.meaningSource);
      else if (g?.source) sources.push(g.source);
      if (isSubstantiveEn(clean) && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        concepts.push(clean);
      }
    }
  }

  const totalTokens = Math.max(1, padachheda.tokenAnalyses.length);
  const coverage = tokenEnMap.size / totalTokens;
  if (coverage < 0.45 || concepts.length < 2) {
    return {
      translation: "",
      status: "INSUFFICIENT_EVIDENCE",
      confidence: 0,
      usedSargaContext: false,
      evidenceSources: Array.from(new Set(sources)),
    };
  }

  const rel = layered.relationships;
  const isSpeech = rel.speechEvent.isSpeech;
  const isQuestion = padachheda.tokenAnalyses.some((t) => EN_INTERROGATIVES.has(t.normalizedToken));
  const neg = layered.semanticRepresentation.negation.present;

  const resolveName = (tokStr: string | null | undefined): string | null => {
    if (!tokStr) return null;
    const val = sanitizeGlossForNaturalText(literalByTok.get(tokStr) || graphGlosses?.get(tokStr)?.en);
    return val && isSubstantiveEn(val) ? val : null;
  };

  const spk = resolveName(rel.speechEvent.speaker) || sargaContext?.activeSpeaker?.en || null;
  const lst = resolveName(rel.speechEvent.listener) || sargaContext?.activeListener?.en || null;
  const subj =
    resolveName(rel.agentCandidates[0]?.token) ||
    layered.layers.contextualInterpretation.sharedEntities[0] ||
    sargaContext?.recentEntities[0]?.en ||
    null;
  const obj = resolveName(rel.objectCandidates[0]?.token);
  const act = sanitizeGlossForNaturalText(rel.mainActionCandidates[0]?.en);

  let usedSargaContext = false;
  if ((!resolveName(rel.speechEvent.speaker) && spk) || (!resolveName(rel.agentCandidates[0]?.token) && subj)) {
    usedSargaContext = true;
  }

  let storySentence = "";
  const topicList = joinNaturalListEn(concepts.filter((c) => c !== spk && c !== lst && c !== subj).slice(0, 3));

  if (isSpeech && spk && topicList) {
    storySentence = lst
      ? `${spk} spoke to ${lst} about ${topicList}.`
      : `${spk} spoke about ${topicList}.`;
  } else if (isQuestion && spk && topicList) {
    storySentence = lst
      ? `${spk} asked ${lst} about ${topicList}.`
      : `${spk} inquired about ${topicList}.`;
  } else if (act && isSubstantiveEn(act) && subj) {
    const negPrefix = neg ? "did not " : "";
    storySentence = obj
      ? `${subj} ${negPrefix}${act} ${obj}.`
      : `${subj} ${negPrefix}${act}.`;
  }

  if (!storySentence || storySentence.split(/\s+/).length < 4) {
    return {
      translation: "",
      status: "INSUFFICIENT_EVIDENCE",
      confidence: 0,
      usedSargaContext: false,
      evidenceSources: Array.from(new Set(sources)),
    };
  }

  return {
    translation: storySentence,
    status: "GENERATED_DRAFT",
    confidence: Number(Math.min(0.82, 0.42 + coverage * 0.4).toFixed(2)),
    usedSargaContext,
    evidenceSources: Array.from(new Set(sources)),
  };
}
