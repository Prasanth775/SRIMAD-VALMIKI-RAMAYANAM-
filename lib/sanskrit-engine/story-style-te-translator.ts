import type { LayeredShlokaMeaning } from "./meaning-reconstruction";
import type { PadachhedaResult } from "./padachheda";
import type { ShlokaTatparyaRecord } from "../tatparya/tatparya-store";
import {
  sanitizeGlossForNaturalText,
  type GraphGlossEntry,
  type SargaRunningContext,
} from "./semantic-meaning-engine";
import type { StoryTranslationStatus } from "./story-style-en-translator";

export interface TeluguStoryTranslationResult {
  translation: string;
  status: StoryTranslationStatus;
  confidence: number;
  usedSargaContext: boolean;
  evidenceSources: string[];
}

const TE_STOP_GLOSSES = new Set([
  "మరియు", "కూడా", "నిశ్చయముగా", "నిజముగా", "తరువాత", "అప్పుడు", "అతడు", "ఆమె",
  "అది", "ఇది", "నేను", "నీవు", "వారు", "అతని యొక్క", "అతనిచే", "నా యొక్క",
  "ఆమెను", "నన్ను", "ఇక్కడ", "అందరు", "అన్ని", "వైపు", "ఏ విధముగా", "ఈ విధముగా",
  "విధముగా", "పలికెను", "వారు పలికిరి", "వెళ్ళెను", "వెళ్ళి", "విని", "ఆయెను",
  "ఉండెను", "అనెను", "మాట", "మాటలు", "వలె", "మరల", "ఆ సమయమున", "అటుపిమ్మట",
  "ఏమి", "ఎవరు", "ఎప్పుడు", "ఎక్కడ",
]);

const TE_ENTITY_NAMES: Record<string, string> = {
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

const TE_INTERROGATIVES = new Set([
  "कः", "का", "किम्", "कथम्", "कुतः", "कदा", "क्व", "किमर्थम्", "कोन्वस्मिन्", "कस्य", "केन", "कस्मात्",
]);

function isSubstantiveTe(gloss: string): boolean {
  if (!gloss) return false;
  const trimmed = gloss.trim();
  if (TE_STOP_GLOSSES.has(trimmed)) return false;
  // Ensure Telugu script characters exist and avoid English-only glosses
  return /[\u0C00-\u0C7F]/.test(trimmed) && trimmed.length >= 2;
}

export function generateTeluguStoryTranslation(params: {
  padachheda: PadachhedaResult;
  layered: LayeredShlokaMeaning;
  existingTe: ShlokaTatparyaRecord;
  authoringTe?: string | null;
  sargaContext?: SargaRunningContext | null;
  graphGlosses?: Map<string, GraphGlossEntry>;
}): TeluguStoryTranslationResult {
  const {
    padachheda,
    layered,
    existingTe,
    authoringTe = null,
    sargaContext = null,
    graphGlosses,
  } = params;

  const sources: string[] = [];

  if (existingTe.status === "VERIFIED" && existingTe.tatparya) {
    sources.push(existingTe.source);
    return {
      translation: existingTe.tatparya,
      status: "VERIFIED",
      confidence: 1.0,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }
  if (authoringTe) {
    sources.push("authoring_shlokaMeaning_te");
    return {
      translation: authoringTe,
      status: "VERIFIED",
      confidence: 0.99,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }
  if (existingTe.status === "NEEDS_REVIEW" && existingTe.tatparya) {
    sources.push(existingTe.source);
    return {
      translation: existingTe.tatparya,
      status: "NEEDS_REVIEW",
      confidence: 0.85,
      usedSargaContext: false,
      evidenceSources: sources,
    };
  }

  const literalByTok = new Map<string, string>();
  for (const w of layered.layers.literalWordMeanings) {
    const clean = sanitizeGlossForNaturalText(w.te);
    if (clean) literalByTok.set(w.token, clean);
  }

  const tokenTeMap = new Map<string, string>();
  const concepts: string[] = [];
  const seen = new Set<string>();

  for (const tok of padachheda.tokenAnalyses) {
    const norm = tok.normalizedToken;
    const g = graphGlosses?.get(norm);
    const clean = sanitizeGlossForNaturalText(tok.teluguMeaning || literalByTok.get(norm) || g?.te);
    if (clean) {
      tokenTeMap.set(norm, clean);
      if (tok.meaningSource) sources.push(tok.meaningSource);
      else if (g?.source) sources.push(g.source);
      if (isSubstantiveTe(clean) && !seen.has(clean)) {
        seen.add(clean);
        concepts.push(clean);
      }
    }
  }

  const totalTokens = Math.max(1, padachheda.tokenAnalyses.length);
  const coverage = tokenTeMap.size / totalTokens;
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
  const isQuestion = padachheda.tokenAnalyses.some((t) => TE_INTERROGATIVES.has(t.normalizedToken));
  const neg = layered.semanticRepresentation.negation.present;

  const resolveName = (tokStr: string | null | undefined): string | null => {
    if (!tokStr) return null;
    const val = sanitizeGlossForNaturalText(literalByTok.get(tokStr) || graphGlosses?.get(tokStr)?.te);
    return val && isSubstantiveTe(val) ? val : null;
  };

  const spk = resolveName(rel.speechEvent.speaker) || sargaContext?.activeSpeaker?.te || null;
  const lst = resolveName(rel.speechEvent.listener) || sargaContext?.activeListener?.te || null;
  const sharedEntity = layered.layers.contextualInterpretation.sharedEntities[0];
  const subj =
    resolveName(rel.agentCandidates[0]?.token) ||
    (sharedEntity ? TE_ENTITY_NAMES[sharedEntity] || null : null) ||
    sargaContext?.recentEntities[0]?.te ||
    null;
  const obj = resolveName(rel.objectCandidates[0]?.token);
  const act = sanitizeGlossForNaturalText(rel.mainActionCandidates[0]?.te);

  let usedSargaContext = false;
  if ((!resolveName(rel.speechEvent.speaker) && spk) || (!resolveName(rel.agentCandidates[0]?.token) && subj)) {
    usedSargaContext = true;
  }

  let storySentence = "";
  const topicList = concepts.filter((c) => c !== spk && c !== lst && c !== subj).slice(0, 3).join(", ");

  if (isSpeech && spk && topicList) {
    storySentence = lst
      ? `${spk} ${lst}తో ${topicList} గురించి చెప్పారు.`
      : `${spk} ${topicList} గురించి పలికారు.`;
  } else if (isQuestion && spk && topicList) {
    storySentence = lst
      ? `${spk} ${lst}ను ${topicList} గురించి అడిగారు.`
      : `${spk} ${topicList} గురించి ప్రశ్నించారు.`;
  } else if (act && isSubstantiveTe(act) && subj) {
    const negSuffix = neg ? " లేదు" : "";
    storySentence = obj
      ? `${subj} ${obj}ను ${act}${negSuffix}.`
      : `${subj} ${act}${negSuffix}.`;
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
