import type { LayeredShlokaMeaning } from "./meaning-reconstruction";
import type { PadachhedaResult } from "./padachheda";
import type { ShlokaTatparyaRecord } from "../tatparya/tatparya-store";

export type SemanticMeaningStatus =
  | "VERIFIED"
  | "NEEDS_REVIEW"
  | "GENERATED_SEMANTIC_DRAFT"
  | "INSUFFICIENT_EVIDENCE";

export type SemanticFrameType =
  | "VERIFIED_EXISTING"
  | "NEEDS_REVIEW_EXISTING"
  | "SPEECH_EVENT"
  | "INQUIRY_QUESTION"
  | "DESCRIPTIVE_ATTRIBUTE"
  | "ACTION_EVENT"
  | "INSUFFICIENT";

export interface SargaRunningContext {
  kanda: number;
  sarga: number;
  activeSpeaker: { en: string; te: string } | null;
  activeListener: { en: string; te: string } | null;
  recentEntities: Array<{ en: string; te: string }>;
  lastCoordinate: string | null;
}

export interface SemanticMeaningRecord {
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  originalSanskrit: string;
  frameType: SemanticFrameType;
  semanticMeaningEn: string;
  semanticMeaningTe: string;
  statusEn: SemanticMeaningStatus;
  statusTe: SemanticMeaningStatus;
  confidenceEn: number;
  confidenceTe: number;
  usedSargaContext: boolean;
  evidenceSources: string[];
  unresolvedTokens: string[];
}

export interface ProcessedMeaningEntry {
  meaning: string;
  source: string;
}

export interface GraphGlossEntry {
  en: string | null;
  te: string | null;
  confidence: number;
  source: string;
}

const INTERROGATIVE_TOKENS = new Set([
  "कः",
  "का",
  "किम्",
  "कथम्",
  "कुतः",
  "कदा",
  "क्व",
  "किमर्थम्",
  "कोन्वस्मिन्",
  "कस्य",
  "केन",
  "कस्मात्",
]);

const ENTITY_TE_MAP: Record<string, string> = {
  Rama: "శ్రీరాముడు",
  Sita: "సీతాదేవి",
  Lakshmana: "లక్ష్మణుడు",
  Hanuman: "హనుమంతుడు",
  Ravana: "రావణుడు",
  Sugriva: "సుగ్రీవుడు",
  Bharata: "భరతుడు",
  Dasharatha: "దశరథ మహారాజు",
  Vibhishana: "విభీషణుడు",
  Vasishtha: "వసిష్ఠ మహర్షి",
  Vishwamitra: "విశ్వామిత్ర మహర్షి",
  Valmiki: "వాల్మీకి మహర్షి",
  Narada: "నారద మహర్షి",
  Ayodhya: "అయోధ్య",
  Lanka: "లంక",
};

const STOP_GLOSS_WORDS = new Set([
  "and",
  "or",
  "also",
  "even",
  "indeed",
  "reportedly",
  "surely",
  "then",
  "thereafter",
  "now",
  "thus",
  "so",
  "verily",
  "here",
  "there",
  "he",
  "she",
  "it",
  "they",
  "we",
  "i",
  "you",
  "him",
  "her",
  "his",
  "my",
  "your",
  "their",
  "of him",
  "by him",
  "of me",
  "that",
  "this",
  "these",
  "those",
  "all",
  "as",
  "just as",
  "towards",
  "from",
  "with",
  "in",
  "on",
  "at",
  "by",
  "for",
  "to",
  "what",
  "who",
  "whom",
  "whose",
  "which",
  "where",
  "when",
  "why",
  "how",
  "if",
  "shall",
  "will",
  "was",
  "were",
  "is",
  "are",
  "be",
  "became",
  "having",
  "spoke",
  "said",
  "asked",
  "went",
  "came",
  "words",
  "speech",
  "statement",
  "like",
  "alone",
  "again",
  "at that time",
  "they spoke",
  "మరియు",
  "కూడా",
  "నిశ్చయముగా",
  "నిజముగా",
  "తరువాత",
  "అప్పుడు",
  "అతడు",
  "ఆమె",
  "అది",
  "ఇది",
  "నేను",
  "నీవు",
  "వారు",
  "అతని యొక్క",
  "అతనిచే",
  "నా యొక్క",
  "ఆమెను",
  "నన్ను",
  "ఇక్కడ",
  "అందరు",
  "అన్ని",
  "వైపు",
  "ఏ విధముగా",
  "ఈ విధముగా",
  "విధముగా",
  "పలికెను",
  "వారు పలికిరి",
  "వెళ్ళెను",
  "వెళ్ళి",
  "విని",
  "ఆయెను",
  "ఉండెను",
  "అనెను",
  "మాట",
  "మాటలు",
  "వలె",
  "మరల",
  "ఆ సమయమున",
  "అటుపిమ్మట",
  "ఏమి",
  "ఎవరు",
  "ఎప్పుడు",
  "ఎక్కడ",
]);

/** Strip raw grammatical parentheticals such as `(neuter)` or `(case 1)` so output reads naturally. */
export function sanitizeGlossForNaturalText(raw: string | null | undefined): string {
  if (!raw) return "";
  let cleaned = raw
    .replace(/\([^)]*\)/g, "")
    .split(",")[0]
    .split(";")[0]
    .trim();
  // Remove stray multiple spaces
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned;
}

function isMeaningfulContentGloss(gloss: string): boolean {
  if (!gloss) return false;
  const lower = gloss.toLowerCase().trim();
  if (STOP_GLOSS_WORDS.has(lower) || STOP_GLOSS_WORDS.has(gloss.trim())) return false;
  if (/^(of |by |to |from |in |with |having )/.test(lower)) return false;
  return gloss.trim().length >= 3;
}

function hasRawGrammarArtifact(text: string): boolean {
  return /\((neuter|masculine|feminine|case\s*\d|indeclinable|singular|plural|dual)\)/i.test(text);
}

function isNamedParticipant(gloss: string | null | undefined): boolean {
  if (!gloss) return false;
  const lower = gloss.toLowerCase().trim();
  if (STOP_GLOSS_WORDS.has(lower) || STOP_GLOSS_WORDS.has(gloss.trim())) return false;
  if (/^(of |by |to |from |in |with |having )/.test(lower)) return false;
  return gloss.trim().length >= 3;
}

function resolveEntityPair(
  tokenOrLabel: string | null | undefined,
  layered: LayeredShlokaMeaning,
  graphGlosses?: Map<string, GraphGlossEntry>
): { en: string; te: string } | null {
  if (!tokenOrLabel) return null;
  if (ENTITY_TE_MAP[tokenOrLabel]) {
    return { en: tokenOrLabel, te: ENTITY_TE_MAP[tokenOrLabel] };
  }
  const lit = layered.layers.literalWordMeanings.find((w) => w.token === tokenOrLabel);
  const g = graphGlosses?.get(tokenOrLabel);
  const en = sanitizeGlossForNaturalText(lit?.en || g?.en);
  const te = sanitizeGlossForNaturalText(lit?.te || g?.te);
  if (isNamedParticipant(en) && isNamedParticipant(te)) return { en, te };
  return null;
}

function collectConceptGlosses(
  padachheda: PadachhedaResult,
  layered: LayeredShlokaMeaning,
  graphGlosses?: Map<string, GraphGlossEntry>
): { enConcepts: string[]; teConcepts: string[]; tokenEnMap: Map<string, string>; tokenTeMap: Map<string, string> } {
  const enConcepts: string[] = [];
  const teConcepts: string[] = [];
  const enSeen = new Set<string>();
  const teSeen = new Set<string>();
  const tokenEnMap = new Map<string, string>();
  const tokenTeMap = new Map<string, string>();

  const literalByTok = new Map<string, { en: string | null; te: string | null }>();
  for (const w of layered.layers.literalWordMeanings) {
    literalByTok.set(w.token, { en: w.en, te: w.te });
  }

  for (const tok of padachheda.tokenAnalyses) {
    const norm = tok.normalizedToken;
    const lit = literalByTok.get(norm);
    const graphHit = graphGlosses?.get(norm);

    const enClean = sanitizeGlossForNaturalText(tok.englishMeaning || lit?.en || graphHit?.en);
    const teClean = sanitizeGlossForNaturalText(tok.teluguMeaning || lit?.te || graphHit?.te);

    if (enClean) tokenEnMap.set(norm, enClean);
    if (teClean) tokenTeMap.set(norm, teClean);

    if (isMeaningfulContentGloss(enClean) && !enSeen.has(enClean.toLowerCase())) {
      enSeen.add(enClean.toLowerCase());
      enConcepts.push(enClean);
    }
    if (isMeaningfulContentGloss(teClean) && !teSeen.has(teClean)) {
      teSeen.add(teClean);
      teConcepts.push(teClean);
    }
  }

  return { enConcepts, teConcepts, tokenEnMap, tokenTeMap };
}

function isCoherentSentence(text: string): boolean {
  if (!text) return false;
  if (hasRawGrammarArtifact(text)) return false;
  const words = text.trim().split(/\s+/);
  return words.length >= 4;
}

export function generateSemanticMeaning(params: {
  kanda: number;
  sarga: number;
  shloka: number;
  originalSanskrit: string;
  padachheda: PadachhedaResult;
  layered: LayeredShlokaMeaning;
  existingEn: ShlokaTatparyaRecord;
  existingTe: ShlokaTatparyaRecord;
  processedEn?: ProcessedMeaningEntry | null;
  sargaContext?: SargaRunningContext | null;
  graphGlosses?: Map<string, GraphGlossEntry>;
}): { record: SemanticMeaningRecord; nextContext: SargaRunningContext } {
  const {
    kanda,
    sarga,
    shloka,
    originalSanskrit,
    padachheda,
    layered,
    existingEn,
    existingTe,
    processedEn = null,
    sargaContext = null,
    graphGlosses,
  } = params;

  const coord = `${kanda}.${sarga}.${shloka}`;
  const tokens = padachheda.tokenAnalyses.map((t) => t.normalizedToken);
  const { enConcepts, teConcepts, tokenEnMap, tokenTeMap } = collectConceptGlosses(
    padachheda,
    layered,
    graphGlosses
  );

  const unresolvedTokens = padachheda.tokenAnalyses
    .filter((t) => !t.knownInLexicon && !tokenEnMap.has(t.normalizedToken) && !tokenTeMap.has(t.normalizedToken))
    .map((t) => t.normalizedToken);

  const evidenceSources = Array.from(
    new Set(
      padachheda.tokenAnalyses
        .map((t) => t.meaningSource || graphGlosses?.get(t.normalizedToken)?.source || null)
        .filter((s): s is string => Boolean(s))
    )
  );

  // Extract participants & Sarga context
  const rel = layered.relationships;
  const isSpeech = rel.speechEvent.isSpeech;
  const isQuestion = tokens.some((t) => INTERROGATIVE_TOKENS.has(t));
  const neg = layered.semanticRepresentation.negation.present;

  const explicitSpeaker = resolveEntityPair(rel.speechEvent.speaker, layered, graphGlosses);
  const explicitListener = resolveEntityPair(rel.speechEvent.listener, layered, graphGlosses);
  const explicitAgent = resolveEntityPair(rel.agentCandidates[0]?.token, layered, graphGlosses);
  const explicitObject = resolveEntityPair(rel.objectCandidates[0]?.token, layered, graphGlosses);

  const contextEntities = layered.layers.contextualInterpretation.sharedEntities
    .map((e) => resolveEntityPair(e, layered, graphGlosses))
    .filter((x): x is { en: string; te: string } => Boolean(x));

  const fallbackContextSpeaker = sargaContext?.activeSpeaker || null;
  const fallbackContextListener = sargaContext?.activeListener || null;
  const fallbackContextEntity =
    contextEntities[0] || sargaContext?.recentEntities[0] || null;

  let usedSargaContext = false;

  // Build next Sarga context for subsequent shlokas
  const updatedEntities = [
    ...contextEntities,
    ...(explicitAgent ? [explicitAgent] : []),
    ...(sargaContext?.recentEntities || []),
  ].slice(0, 4);

  const nextContext: SargaRunningContext = {
    kanda,
    sarga,
    activeSpeaker: isSpeech
      ? explicitSpeaker || explicitAgent || fallbackContextSpeaker
      : isQuestion
        ? fallbackContextSpeaker
        : null,
    activeListener: isSpeech
      ? explicitListener || explicitObject || fallbackContextListener
      : isQuestion
        ? fallbackContextListener
        : null,
    recentEntities: updatedEntities,
    lastCoordinate: coord,
  };

  // 1. Check existing VERIFIED / NEEDS_REVIEW / processed EN
  let semanticMeaningEn = "";
  let statusEn: SemanticMeaningStatus = "INSUFFICIENT_EVIDENCE";
  let confidenceEn = 0;

  let semanticMeaningTe = "";
  let statusTe: SemanticMeaningStatus = "INSUFFICIENT_EVIDENCE";
  let confidenceTe = 0;

  let frameType: SemanticFrameType = "INSUFFICIENT";

  if (existingEn.status === "VERIFIED" && existingEn.tatparya) {
    semanticMeaningEn = existingEn.tatparya;
    statusEn = "VERIFIED";
    confidenceEn = 1.0;
    frameType = "VERIFIED_EXISTING";
    evidenceSources.unshift(existingEn.source);
  } else if (processedEn?.meaning) {
    semanticMeaningEn = processedEn.meaning;
    statusEn = "VERIFIED";
    confidenceEn = 0.98;
    frameType = "VERIFIED_EXISTING";
    evidenceSources.unshift(processedEn.source);
  } else if (existingEn.status === "NEEDS_REVIEW" && existingEn.tatparya) {
    semanticMeaningEn = existingEn.tatparya;
    statusEn = "NEEDS_REVIEW";
    confidenceEn = 0.85;
    frameType = "NEEDS_REVIEW_EXISTING";
    evidenceSources.unshift(existingEn.source);
  }

  if (existingTe.status === "VERIFIED" && existingTe.tatparya) {
    semanticMeaningTe = existingTe.tatparya;
    statusTe = "VERIFIED";
    confidenceTe = 1.0;
    if (frameType === "INSUFFICIENT") frameType = "VERIFIED_EXISTING";
  } else if (existingTe.status === "NEEDS_REVIEW" && existingTe.tatparya) {
    semanticMeaningTe = existingTe.tatparya;
    statusTe = "NEEDS_REVIEW";
    confidenceTe = 0.85;
    if (frameType === "INSUFFICIENT") frameType = "NEEDS_REVIEW_EXISTING";
  }

  // 2. Semantic Whole-Shloka Composition when not already VERIFIED/NEEDS_REVIEW
  const totalTokens = Math.max(1, padachheda.tokenAnalyses.length);
  const resolvedEnCount = tokenEnMap.size;
  const resolvedTeCount = tokenTeMap.size;
  const enCoverage = resolvedEnCount / totalTokens;
  const teCoverage = resolvedTeCount / totalTokens;

  const act = rel.mainActionCandidates[0];
  const actEn = sanitizeGlossForNaturalText(act?.en || (act?.token ? tokenEnMap.get(act.token) : null));
  const actTe = sanitizeGlossForNaturalText(act?.te || (act?.token ? tokenTeMap.get(act.token) : null));

  // Compose English Semantic Meaning if still missing
  if (statusEn === "INSUFFICIENT_EVIDENCE") {
    let draftEn = "";
    let candidateFrame: SemanticFrameType = "INSUFFICIENT";

    if (isSpeech && enConcepts.length >= 2) {
      const spk = explicitSpeaker?.en || explicitAgent?.en || fallbackContextSpeaker?.en;
      const lst = explicitListener?.en || explicitObject?.en || fallbackContextListener?.en;
      if (!explicitSpeaker && fallbackContextSpeaker) usedSargaContext = true;
      const topicConcepts = enConcepts.slice(0, 4).join(", ");
      if (spk && lst) {
        draftEn = `${spk} addressed ${lst} regarding ${topicConcepts}.`;
      } else if (spk) {
        draftEn = `${spk} spoke regarding ${topicConcepts}.`;
      } else {
        draftEn = `The speaker conveyed a statement concerning ${topicConcepts}.`;
      }
      candidateFrame = "SPEECH_EVENT";
    } else if (isQuestion && enConcepts.length >= 2) {
      const spk = fallbackContextSpeaker?.en || explicitAgent?.en;
      const lst = fallbackContextListener?.en;
      if (fallbackContextSpeaker) usedSargaContext = true;
      const themes = enConcepts.slice(0, 4).join(", ");
      if (spk && lst) {
        draftEn = `${spk} asked ${lst} about ${themes}.`;
      } else if (spk) {
        draftEn = `${spk} inquired about ${themes}.`;
      } else {
        draftEn = `This verse raises an inquiry concerning ${themes}.`;
      }
      candidateFrame = "INQUIRY_QUESTION";
    } else if (actEn && (explicitAgent?.en || explicitObject?.en) && enCoverage >= 0.45) {
      const subj = explicitAgent?.en || fallbackContextEntity?.en;
      if (!explicitAgent && fallbackContextEntity) usedSargaContext = true;
      const obj = explicitObject?.en;
      const negPrefix = neg ? "did not " : "";
      if (subj && obj) {
        draftEn = `${subj} ${negPrefix}${actEn} ${obj}.`;
      } else if (subj) {
        draftEn = `${subj} ${negPrefix}${actEn}.`;
      } else if (obj) {
        draftEn = `The action ${negPrefix}${actEn} involves ${obj}.`;
      }
      candidateFrame = "ACTION_EVENT";
    } else if ((explicitAgent?.en || fallbackContextEntity?.en) && enConcepts.length >= 3 && enCoverage >= 0.45) {
      const subj = explicitAgent?.en || fallbackContextEntity?.en;
      if (!explicitAgent && fallbackContextEntity) usedSargaContext = true;
      const attrs = enConcepts.filter((c) => c !== subj).slice(0, 4);
      if (attrs.length >= 2) {
        draftEn = `${subj} is described in terms of ${attrs.join(", ")}.`;
        candidateFrame = "DESCRIPTIVE_ATTRIBUTE";
      }
    }

    if (isCoherentSentence(draftEn) && enCoverage >= 0.4) {
      semanticMeaningEn = draftEn;
      statusEn = "GENERATED_SEMANTIC_DRAFT";
      confidenceEn = Number(Math.min(0.82, 0.42 + enCoverage * 0.4).toFixed(2));
      if (frameType === "INSUFFICIENT") frameType = candidateFrame;
    }
  }

  // Compose Telugu Semantic Meaning if still missing
  if (statusTe === "INSUFFICIENT_EVIDENCE") {
    let draftTe = "";
    let candidateFrame: SemanticFrameType = "INSUFFICIENT";

    if (isSpeech && teConcepts.length >= 2) {
      const spk = explicitSpeaker?.te || explicitAgent?.te || fallbackContextSpeaker?.te;
      const lst = explicitListener?.te || explicitObject?.te || fallbackContextListener?.te;
      if (!explicitSpeaker && fallbackContextSpeaker) usedSargaContext = true;
      const topicConcepts = teConcepts.slice(0, 4).join(", ");
      if (spk && lst) {
        draftTe = `${spk} ${lst}తో ${topicConcepts} గురించి చెప్పారు.`;
      } else if (spk) {
        draftTe = `${spk} ${topicConcepts} గురించి పలికారు.`;
      } else {
        draftTe = `${topicConcepts} గురించి ఈ శ్లోకంలో వక్త చెప్పారు.`;
      }
      candidateFrame = "SPEECH_EVENT";
    } else if (isQuestion && teConcepts.length >= 2) {
      const spk = fallbackContextSpeaker?.te || explicitAgent?.te;
      const lst = fallbackContextListener?.te;
      if (fallbackContextSpeaker) usedSargaContext = true;
      const themes = teConcepts.slice(0, 4).join(", ");
      if (spk && lst) {
        draftTe = `${spk} ${lst}ను ${themes} గురించి అడిగారు.`;
      } else if (spk) {
        draftTe = `${spk} ${themes} గురించి ప్రశ్నించారు.`;
      } else {
        draftTe = `ఈ శ్లోకంలో ${themes} గురించి ప్రశ్న వేయబడింది.`;
      }
      candidateFrame = "INQUIRY_QUESTION";
    } else if (actTe && (explicitAgent?.te || explicitObject?.te) && teCoverage >= 0.45) {
      const subj = explicitAgent?.te || fallbackContextEntity?.te;
      if (!explicitAgent && fallbackContextEntity) usedSargaContext = true;
      const obj = explicitObject?.te;
      const negSuffix = neg ? " లేదు" : "";
      if (subj && obj) {
        draftTe = `${subj} ${obj}ను ${actTe}${negSuffix}.`;
      } else if (subj) {
        draftTe = `${subj} ${actTe}${negSuffix}.`;
      } else if (obj) {
        draftTe = `${obj} విషయంలో ${actTe}${negSuffix}.`;
      }
      candidateFrame = "ACTION_EVENT";
    } else if ((explicitAgent?.te || fallbackContextEntity?.te) && teConcepts.length >= 3 && teCoverage >= 0.45) {
      const subj = explicitAgent?.te || fallbackContextEntity?.te;
      if (!explicitAgent && fallbackContextEntity) usedSargaContext = true;
      const attrs = teConcepts.filter((c) => c !== subj).slice(0, 4);
      if (attrs.length >= 2) {
        draftTe = `${subj} ${attrs.join(", ")} మొదలైన లక్షణాలతో వర్ణించబడ్డారు.`;
        candidateFrame = "DESCRIPTIVE_ATTRIBUTE";
      }
    }

    if (isCoherentSentence(draftTe) && teCoverage >= 0.4) {
      semanticMeaningTe = draftTe;
      statusTe = "GENERATED_SEMANTIC_DRAFT";
      confidenceTe = Number(Math.min(0.82, 0.42 + teCoverage * 0.4).toFixed(2));
      if (frameType === "INSUFFICIENT") frameType = candidateFrame;
    }
  }

  return {
    record: {
      coordinate: coord,
      kanda,
      sarga,
      shloka,
      originalSanskrit,
      frameType,
      semanticMeaningEn,
      semanticMeaningTe,
      statusEn,
      statusTe,
      confidenceEn,
      confidenceTe,
      usedSargaContext,
      evidenceSources,
      unresolvedTokens,
    },
    nextContext,
  };
}
