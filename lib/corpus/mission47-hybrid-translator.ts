import {
  analyzeEnglishExplanation,
  englishTokenJaccard,
  normalizeEnglishKey,
  type EnglishSemanticAnalysis,
} from "./mission40-en-to-te-engine";
import {
  parseEnglishPropositionsDeeply,
  scoreTeluguMeaningQuality,
  type DeepEnglishParse,
} from "./mission43-en-to-te-intelligence";

export type Mission47MatchCategory =
  | "EXACT"
  | "SEMANTIC"
  | "STRONG_PARTIAL"
  | "THEMATIC"
  | "PARTIAL"
  | "PENDING";

export interface Layer1EnglishAnalysis extends DeepEnglishParse {
  cleanedEnglish: string;
  paraphraseKey: string;
  propositions: string[];
  contentTokens: string[];
  actions: string[];
  locations: string[];
  weapons: string[];
}

export interface Layer2CharacterAnalysis {
  characters: string[];
  resolvedCharacters: string[];
  speaker: string | null;
  listener: string | null;
  pronounResolvedCount: number;
}

export interface Layer4SanskritAnalysis {
  characters: string[];
  hasNegation: boolean;
  actions: string[];
}

export interface Mission47ConfidenceScores {
  englishSemanticSimilarity: number;
  propositionCoverage: number;
  characterConsistency: number;
  incidentConsistency: number;
  actionConsistency: number;
  negationConsistency: number;
  sanskritCorrespondence: number;
  teluguSourceReliability: number;
  contextRelevance: number;
  teluguNaturalness: number;
  completeness: number;
  overall: number;
}

const STOP_WORDS = new Set([
  "the", "and", "with", "that", "this", "from", "into", "who", "whom", "whose",
  "which", "having", "been", "were", "was", "are", "for", "his", "her", "their",
  "they", "them", "him", "she", "all", "one", "upon", "then", "also", "thus",
  "there", "here", "when", "where", "while", "what", "said", "spoke", "told",
  "having", "being", "after", "before", "unto", "like", "very", "most", "such",
]);

const ALT_NAME_RULES: Array<[RegExp, string]> = [
  [/\b(Raghava|Kakutstha|Dasharathi|son of Dasharatha|Sri Rama|Raghunandana|Raghupati)\b/gi, "Rama"],
  [/\b(Vaidehi|Janaki|Maithili|daughter of Janaka|Sita Devi)\b/gi, "Sita"],
  [/\b(Saumitri|son of Sumitra)\b/gi, "Lakshmana"],
  [/\b(Maruti|Anjaneya|son of Vayu|son of Wind|Pavanputra|great monkey)\b/gi, "Hanuman"],
  [/\b(Dashagriva|King of Lanka|Lord of Rakshasas|ten-headed|ten headed)\b/gi, "Ravana"],
  [/\b(son of Kaikeyi)\b/gi, "Bharata"],
  [/\b(King of Kosala|monarch of Ayodhya|king Dasaratha|Dasaratha)\b/gi, "Dasharatha"],
  [/\b(King of Vanaras|lord of monkeys|monkey king)\b/gi, "Sugriva"],
  [/\b(son of Gadhi|Kaushika)\b/gi, "Vishwamitra"],
  [/\b(Meghanada|son of Ravana)\b/gi, "Indrajit"],
];

const SYNONYM_RULES: Array<[RegExp, string]> = [
  [/\b(replied|answered|addressed|spake|uttered|exclaimed)\b/gi, "spoke"],
  [/\b(slew|slain|killed|destroyed|struck down|annihilated)\b/gi, "killed"],
  [/\b(proceeded|departed|went|journeyed|repaired|marched)\b/gi, "went"],
  [/\b(woods|jungle|wilderness)\b/gi, "forest"],
  [/\b(sea|waters)\b/gi, "ocean"],
  [/\b(shaft|shafts|arrows|dart|darts)\b/gi, "arrow"],
  [/\b(hill|hills|peak|mountains)\b/gi, "mountain"],
  [/\b(monarch|ruler|sovereign|emperor)\b/gi, "king"],
  [/\b(muni|rishi|ascetic|hermit)\b/gi, "sage"],
  [/\b(consort|spouse)\b/gi, "wife"],
  [/\b(demons|ogres|rakshasa)\b/gi, "rakshasas"],
  [/\b(monkeys|vanara)\b/gi, "vanaras"],
];

const ACTION_KEYWORDS = [
  "spoke", "killed", "went", "saw", "heard", "gave", "took", "entered",
  "fought", "praised", "wept", "bowed", "protected", "sent", "brought",
  "asked", "ordered", "returned", "worshipped", "blessed", "cursed",
];

const LOCATION_KEYWORDS = [
  "Ayodhya", "Lanka", "Chitrakoota", "Chitrakuta", "Dandaka", "Kishkindha",
  "Panchavati", "Sarayu", "Ganga", "ocean", "forest", "hermitage", "mountain",
  "city", "palace", "river", "sky", "battlefield",
];

const WEAPON_KEYWORDS = [
  "bow", "arrow", "sword", "mace", "weapon", "chariot", "armour", "club",
];

export const FEMALE_CHARACTERS = new Set([
  "Sita", "Kaikeyi", "Kausalya", "Sumitra", "Shurpanakha", "Tara", "Mandodari", "Shabari",
]);

export function cleanEnglishExplanation(raw: string): string {
  return (raw || "")
    .replace(/।।.*?।।/g, " ")
    .replace(/[\u0900-\u097F]+/g, " ")
    .replace(/This is the end of the .*?sarga.*$/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeParaphraseText(raw: string): string {
  let out = cleanEnglishExplanation(raw);
  for (const [rx, canon] of ALT_NAME_RULES) {
    out = out.replace(rx, canon);
  }
  for (const [rx, canon] of SYNONYM_RULES) {
    out = out.replace(rx, canon);
  }
  return out;
}

export function splitEnglishPropositions(cleaned: string): string[] {
  const sents = cleaned
    .split(/(?<=[.!?])\s+|;\s+|,\s+(?=(?:who|which|while|when|because|and\s+(?:he|she|they))\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
  return sents.length > 0 ? sents : cleaned ? [cleaned] : [];
}

export function analyzeEnglishLayer1(rawEnglish: string): Layer1EnglishAnalysis {
  const cleanedEnglish = cleanEnglishExplanation(rawEnglish);
  const para = normalizeParaphraseText(cleanedEnglish);
  const paraphraseKey = normalizeEnglishKey(para);
  const deep = parseEnglishPropositionsDeeply(para);
  const propositions = splitEnglishPropositions(cleanedEnglish);
  const tokens = paraphraseKey
    .split(" ")
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const actions = ACTION_KEYWORDS.filter((a) => new RegExp(`\\b${a}\\b`, "i").test(para));
  const locations = LOCATION_KEYWORDS.filter((l) => new RegExp(`\\b${l}\\b`, "i").test(para));
  const weapons = WEAPON_KEYWORDS.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(para));

  return {
    ...deep,
    cleanedEnglish,
    paraphraseKey,
    propositions,
    contentTokens: Array.from(new Set(tokens)),
    actions,
    locations,
    weapons,
  };
}

export function analyzeCharacterLayer2(
  l1: Layer1EnglishAnalysis,
  lastMale: string | undefined,
  lastFemale: string | undefined
): Layer2CharacterAnalysis {
  const characters = l1.characters.slice();
  const resolvedCharacters = characters.slice();
  let pronounResolvedCount = 0;

  if (resolvedCharacters.length === 0 && l1.pronouns.length > 0) {
    if (l1.pronouns.some((p) => p === "she" || p === "her") && lastFemale) {
      resolvedCharacters.push(lastFemale);
      pronounResolvedCount++;
    } else if (l1.pronouns.some((p) => p === "he" || p === "his" || p === "him") && lastMale) {
      resolvedCharacters.push(lastMale);
      pronounResolvedCount++;
    }
  }

  let speaker: string | null = null;
  let listener: string | null = null;
  if (l1.speechType !== "NARRATIVE" && resolvedCharacters.length >= 1) {
    speaker = resolvedCharacters[0];
    if (resolvedCharacters.length >= 2) listener = resolvedCharacters[1];
  }

  return {
    characters,
    resolvedCharacters,
    speaker,
    listener,
    pronounResolvedCount,
  };
}

const SANSKRIT_CHAR_STEMS: Array<[string, RegExp]> = [
  ["Rama", /राम|राघव|काकुत्स्थ|दाशरथ/],
  ["Sita", /सीत|वैदेह|जानक|मैथिल/],
  ["Lakshmana", /लक्ष्मण|सौमित्र/],
  ["Hanuman", /हनुम|मारुत|अञ्जन|कपि/],
  ["Ravana", /रावण|दशग्रीव|लङ्केश/],
  ["Dasharatha", /दशरथ/],
  ["Bharata", /भरत/],
  ["Sugriva", /सुग्रीव/],
  ["Vali", /वालि/],
  ["Vibhishana", /विभीषण/],
  ["Vishwamitra", /विश्वामित्र|गाध/],
  ["Kaikeyi", /कैकेय/],
];

const SANSKRIT_ACTION_STEMS: Array<[string, RegExp]> = [
  ["spoke", /उवाच|अभ्रवीत्|प्रोवाच|वचन|वाक्य/],
  ["went", /जगाम|गत्वा|प्रविवेश|अगच्छत्/],
  ["killed", /हत्वा|निजघान|जघान|वध/],
  ["saw", /ददर्श|अपश्यत्|दृष्ट्वा/],
  ["heard", /शुश्राव|श्रुत्वा/],
];

export function analyzeSanskritLayer4(sanskritText: string): Layer4SanskritAnalysis {
  const s = (sanskritText || "").trim();
  const characters = SANSKRIT_CHAR_STEMS.filter(([, rx]) => rx.test(s)).map(([c]) => c);
  const actions = SANSKRIT_ACTION_STEMS.filter(([, rx]) => rx.test(s)).map(([a]) => a);
  const hasNegation = /(?:^|\s)(?:न|मा|नहि|नैव)(?:\s|$)/.test(s);
  return { characters, hasNegation, actions };
}

export function computeDynamicConfidence(params: {
  englishSim: number;
  propositionCoverage: number;
  charOverlap: boolean;
  charConflict: boolean;
  incidentMatch: boolean;
  actionOverlap: boolean;
  negationMatch: boolean;
  sanskritCharMatch: boolean;
  sanskritConflict: boolean;
  teluguMeaning: string;
  matchCategory: Mission47MatchCategory;
  sourceVerified: boolean;
}): Mission47ConfidenceScores {
  const quality = scoreTeluguMeaningQuality(
    "placeholder",
    params.teluguMeaning,
    params.matchCategory,
    params.sourceVerified
  );
  const characterConsistency = params.charConflict ? 0.1 : params.charOverlap ? 0.95 : 0.65;
  const incidentConsistency = params.incidentMatch ? 0.92 : 0.55;
  const actionConsistency = params.actionOverlap ? 0.9 : 0.6;
  const negationConsistency = params.negationMatch ? 1.0 : 0.0;
  const sanskritCorrespondence = params.sanskritConflict ? 0.25 : params.sanskritCharMatch ? 0.92 : 0.65;
  const teluguSourceReliability = params.sourceVerified ? 0.98 : 0.82;
  const contextRelevance = params.incidentMatch ? 0.9 : params.englishSim;
  const completeness =
    params.matchCategory === "EXACT" || params.matchCategory === "SEMANTIC"
      ? 0.95
      : params.matchCategory === "STRONG_PARTIAL"
        ? 0.78
        : params.matchCategory === "THEMATIC"
          ? 0.72
          : 0.52;

  const overall = Number(
    (
      0.2 * params.englishSim +
      0.15 * params.propositionCoverage +
      0.15 * characterConsistency +
      0.1 * incidentConsistency +
      0.08 * actionConsistency +
      0.1 * negationConsistency +
      0.07 * sanskritCorrespondence +
      0.05 * teluguSourceReliability +
      0.05 * quality.teluguNaturalness +
      0.05 * completeness
    ).toFixed(3)
  );

  return {
    englishSemanticSimilarity: Number(params.englishSim.toFixed(3)),
    propositionCoverage: Number(params.propositionCoverage.toFixed(3)),
    characterConsistency,
    incidentConsistency,
    actionConsistency,
    negationConsistency,
    sanskritCorrespondence,
    teluguSourceReliability,
    contextRelevance: Number(contextRelevance.toFixed(3)),
    teluguNaturalness: quality.teluguNaturalness,
    completeness,
    overall,
  };
}

export function deduplicateTeluguSentences(sentences: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of sentences) {
    const t = s.trim();
    if (!t || !/[\u0C00-\u0C7F]/.test(t)) continue;
    const key = t.replace(/[\s।.,!?]+/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(/[.।!?]$/.test(t) ? t : `${t}.`);
  }
  return out.join(" ").trim();
}

export { englishTokenJaccard, normalizeEnglishKey, analyzeEnglishExplanation };
