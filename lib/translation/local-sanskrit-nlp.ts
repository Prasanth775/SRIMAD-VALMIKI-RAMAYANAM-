import { SANSKRIT_VOCABULARY } from "../nlp/shloka-explainer";
import { devanagariToIAST } from "../phase3/iast";
import type { HybridTargetLanguage, HybridTranslationStatus } from "./shloka-cache";
import { analyzeMorpheme, splitSandhiTokens, type MorphemeAnalysis } from "./sanskrit-morphology";
import {
  reconstructMultiClauseAnvaya,
  splitShlokaIntoClauseTexts,
} from "./anvaya-parser";
import { generateEnglishSentence, generateTeluguSentence } from "./sentence-generator";

export interface OfflineResolvedWord {
  devanagari: string;
  iast: string;
  grammaticalRole: string;
  englishMeaning: string;
  teluguMeaning: string | null;
  analysisNote?: string;
}

export interface OfflineNlpTranslationResult {
  targetLanguage: HybridTargetLanguage;
  status: HybridTranslationStatus;
  translationText: string;
  coveragePercent: number;
  resolvedWords: OfflineResolvedWord[];
  unresolvedWords: string[];
  provider: string;
  providerVersion: string;
}

export const OFFLINE_NLP_PROVIDER = "local_sanskrit_nlp";
export const OFFLINE_NLP_VERSION = "local-nlp-v7";

/**
 * Curated Telugu lexical equivalents strictly for known entries in SANSKRIT_VOCABULARY.
 * Never fabricates meanings for unknown words.
 */
const TELUGU_LEXICON_BY_KEY: Record<string, string> = {
  "राम": "శ్రీరాముడు",
  "रामः": "శ్రీరాముడు",
  "राघव": "రఘువంశీయుడు (శ్రీరాముడు)",
  "सीता": "సీతాదేవి",
  "सीताम्": "సీతను",
  "हनुमान्": "హనుమంతుడు",
  "हनुमत्": "హనుమంతుడు",
  "वानरः": "వానరుడు",
  "लक्ष्मण": "లక్ష్మణుడు",
  "रावण": "రావణుడు",
  "दशरथ": "దశరథుడు",
  "विभीषण": "విభీషణుడు",
  "सुग्रीव": "సుగ్రీవుడు",
  "अगस्त्य": "అగస్త్య మహర్షి",
  "जाम्बवान्": "జాంబవంతుడు",
  "धर्म": "ధర్మము",
  "धर्मः": "ధర్మము",
  "सत्य": "సత్యము",
  "सत्यम्": "సత్యము",
  "सत्यमेव": "సత్యమే",
  "अर्थ": "అర్థము, ప్రయోజనము",
  "काम": "కోరిక, కామము",
  "मोक्ष": "మోక్షము",
  "बल": "బలము, శక్తి",
  "बलम्": "బలము",
  "बुद्धि": "బుద్ధి, వివేకము",
  "बुद्धिः": "బుద్ధి",
  "तेजस्": "తేజస్సు",
  "तेजः": "తేజస్సు",
  "सत्त्व": "సత్త్వము, ధైర్యము",
  "सत्त्वम्": "సత్త్వము",
  "उत्साह": "ఉత్సాహము",
  "उत्साहः": "ఉత్సాహము",
  "पराक्रम": "పరాక్రమము",
  "विक्रम": "పరాక్రమము, అడుగు",
  "शौर्य": "శౌర్యము, వీరత్వము",
  "धैर्य": "ధైర్యము, స్థిరత్వము",
  "क्षमा": "క్షమ, ఓర్పు",
  "क्रोध": "కోపము",
  "क्रोधः": "కోపము",
  "शोक": "శోకము, దుఃఖము",
  "भय": "భయము",
  "काल": "కాలము",
  "नीति": "నీతి, ధర్మమార్గము",
  "राज": "రాజు",
  "राजा": "రాజు",
  "पिता": "తండ్రి",
  "माता": "తల్లి",
  "पुत्र": "కుమారుడు",
  "पुत्रः": "కుమారుడు",
  "भार्या": "భార్య",
  "वन": "వనము, అడవి",
  "च": "మరియు",
  "तु": "కానీ, అయితే",
  "हि": "నిశ్చయముగా",
  "एव": "మాత్రమే",
  "इति": "అని",
  "न": "కాదు, లేదు",
  "अपि": "కూడా",
  "वा": "లేదా",
  "सह": "తో",
  "विना": "లేకుండా",
  "तपः": "తపస్సు",
  "तपस्": "తపస్సు",
  "महा": "గొప్ప",
  "सर्व": "అన్ని, సమస్త",
  "लोके": "లోకములో",
  "मनः": "మనస్సు",
  "प्राण": "ప్రాణము",
  "सुख": "సుఖము",
  "दुःख": "దుఃఖము",
  "भरत": "భరతుడు",
  "कौसल्या": "కౌసల్య",
  "अयोध्या": "అయోధ్య",
  "लङ्का": "లంక",
  "किष्किन्धा": "కిష్కింధ",
  "युद्ध": "యుద్ధము",
  "बाण": "బాణము",
  "शर": "బాణము",
  "कीर्तिः": "కీర్తి",
  "प्रीतिः": "ప్రేమ",
  "आनन्द": "ఆనందము",
  "पुण्य": "పుణ్యము",
  "पाप": "పాపము",
  "गुरु": "గురువు",
  "मुनि": "ముని",
  "ऋषि": "ఋషి",
  "देव": "దేవత",
  "राक्षस": "రాక్షసుడు",
  "वानर": "వానరుడు",
  "मित्र": "మిత్రుడు",
  "शत्रु": "శత్రువు",
  "लोक": "లోకము",
  "पृथिवी": "భూమి",
  "समुद्र": "సముద్రము",
  "पर्वत": "పర్వతము",
  "नदी": "నది",
  "वृक्ष": "చెట్టు",
  "अग्नि": "అగ్ని",
  "वायु": "వాయువు",
  "सूर्य": "సూర్యుడు",
  "चन्द्र": "చంద్రుడు",
  "तस्य": "అతని యొక్క",
  "ततः": "అటుపిమ్మట",
  "यथा": "ఏ విధముగా",
  "तथा": "ఆ విధముగా",
  "यदि": "ఒకవేళ",
  "अत्र": "ఇక్కడ",
  "तत्र": "అక్కడ",
  "अहम्": "నేను",
  "त्वम्": "నీవు",
  "मम": "నా యొక్క",
  "तव": "నీ యొక్క",
  "भवति": "అవుతుంది, ఉంటుంది",
  "गच्छति": "వెళుతున్నాడు",
  "उवाच": "పలికెను",
  "अब्रवीत्": "చెప్పెను",
  "दृष्ट्वा": "చూసి",
  "श्रुत्वा": "విని",
  "गत्वा": "వెళ్లి",
  "स्थितः": "నిలిచియున్నాడు",
};

const EXTRA_VOCABULARY: Record<
  string,
  { iast: string; grammaticalRole: string; meaning: string }
> = {
  "हनुमान्": { iast: "hanumān", grammaticalRole: "noun", meaning: "Hanuman" },
  "सुग्रीव": { iast: "sugrīva", grammaticalRole: "noun", meaning: "Sugriva" },
  "रावण": { iast: "rāvaṇa", grammaticalRole: "noun", meaning: "Ravana" },
  "विभीषण": { iast: "vibhīṣaṇa", grammaticalRole: "noun", meaning: "Vibhishana" },
  "भरत": { iast: "bharata", grammaticalRole: "noun", meaning: "Bharata" },
  "दशरथ": { iast: "daśaratha", grammaticalRole: "noun", meaning: "Dasharatha" },
  "कौसल्या": { iast: "kausalyā", grammaticalRole: "noun", meaning: "Kausalya" },
  "अयोध्या": { iast: "ayodhyā", grammaticalRole: "noun", meaning: "Ayodhya" },
  "लङ्का": { iast: "laṅkā", grammaticalRole: "noun", meaning: "Lanka" },
  "युद्ध": { iast: "yuddha", grammaticalRole: "noun", meaning: "battle, war" },
  "बाण": { iast: "bāṇa", grammaticalRole: "noun", meaning: "arrow" },
  "शर": { iast: "śara", grammaticalRole: "noun", meaning: "arrow" },
  "कीर्तिः": { iast: "kīrtiḥ", grammaticalRole: "noun", meaning: "fame, renown" },
  "क्रोध": { iast: "krodha", grammaticalRole: "noun", meaning: "anger" },
  "भय": { iast: "bhaya", grammaticalRole: "noun", meaning: "fear" },
  "शोक": { iast: "śoka", grammaticalRole: "noun", meaning: "grief, sorrow" },
  "आनन्द": { iast: "ānanda", grammaticalRole: "noun", meaning: "joy, bliss" },
  "पुण्य": { iast: "puṇya", grammaticalRole: "noun", meaning: "virtue, merit" },
  "पाप": { iast: "pāpa", grammaticalRole: "noun", meaning: "sin, wrong" },
  "गुरु": { iast: "guru", grammaticalRole: "noun", meaning: "teacher, preceptor" },
  "मुनि": { iast: "muni", grammaticalRole: "noun", meaning: "sage" },
  "ऋषि": { iast: "ṛṣi", grammaticalRole: "noun", meaning: "seer, sage" },
  "देव": { iast: "deva", grammaticalRole: "noun", meaning: "deity, god" },
  "राक्षस": { iast: "rākṣasa", grammaticalRole: "noun", meaning: "demon, rakshasa" },
  "वानर": { iast: "vānara", grammaticalRole: "noun", meaning: "vanara, monkey" },
  "मित्र": { iast: "mitra", grammaticalRole: "noun", meaning: "friend" },
  "शत्रु": { iast: "śatru", grammaticalRole: "noun", meaning: "enemy" },
  "लोक": { iast: "loka", grammaticalRole: "noun", meaning: "world" },
  "पृथिवी": { iast: "pṛthivī", grammaticalRole: "noun", meaning: "earth" },
  "समुद्र": { iast: "samudra", grammaticalRole: "noun", meaning: "ocean" },
  "पर्वत": { iast: "parvata", grammaticalRole: "noun", meaning: "mountain" },
  "नदी": { iast: "nadī", grammaticalRole: "noun", meaning: "river" },
  "वृक्ष": { iast: "vṛkṣa", grammaticalRole: "noun", meaning: "tree" },
  "अग्नि": { iast: "agni", grammaticalRole: "noun", meaning: "fire" },
  "वायु": { iast: "vāyu", grammaticalRole: "noun", meaning: "wind" },
  "सूर्य": { iast: "sūrya", grammaticalRole: "noun", meaning: "sun" },
  "चन्द्र": { iast: "candra", grammaticalRole: "noun", meaning: "moon" },
  "तस्य": { iast: "tasya", grammaticalRole: "pronoun", meaning: "his, of him" },
  "ततः": { iast: "tataḥ", grammaticalRole: "particle", meaning: "then, thereafter" },
  "यथा": { iast: "yathā", grammaticalRole: "particle", meaning: "as, just as" },
  "तथा": { iast: "tathā", grammaticalRole: "particle", meaning: "so, thus" },
  "यदि": { iast: "yadi", grammaticalRole: "particle", meaning: "if" },
  "अत्र": { iast: "atra", grammaticalRole: "particle", meaning: "here" },
  "तत्र": { iast: "tatra", grammaticalRole: "particle", meaning: "there" },
  "अहम्": { iast: "aham", grammaticalRole: "pronoun", meaning: "I" },
  "त्वम्": { iast: "tvam", grammaticalRole: "pronoun", meaning: "you" },
  "मम": { iast: "mama", grammaticalRole: "pronoun", meaning: "my, of me" },
  "तव": { iast: "tava", grammaticalRole: "pronoun", meaning: "your, of you" },
  "भवति": { iast: "bhavati", grammaticalRole: "verb", meaning: "becomes, is" },
  "गच्छति": { iast: "gacchati", grammaticalRole: "verb", meaning: "goes" },
  "उवाच": { iast: "uvāca", grammaticalRole: "verb", meaning: "spoke, said" },
  "अब्रवीत्": { iast: "abravīt", grammaticalRole: "verb", meaning: "said, replied" },
  "दृष्ट्वा": { iast: "dṛṣṭvā", grammaticalRole: "verb", meaning: "having seen" },
  "श्रुत्वा": { iast: "śrutvā", grammaticalRole: "verb", meaning: "having heard" },
  "गत्वा": { iast: "gatvā", grammaticalRole: "verb", meaning: "having gone" },
  "स्थितः": { iast: "sthitaḥ", grammaticalRole: "verb", meaning: "stood, remained" },
};

const PARTICLES = new Set(["च", "एव", "इति", "तु", "हि", "अपि", "न", "वा", "खलु", "सह", "विना"]);

const VIBHAKTI_RULES: Array<{
  suffix: string;
  label: string;
  caseRole: string;
  teSuffix: string;
}> = [
  { suffix: "स्य", label: "genitive (-sya)", caseRole: "genitive", teSuffix: " యొక్క" },
  { suffix: "एषु", label: "locative plural (-eṣu)", caseRole: "locative", teSuffix: "లలో" },
  { suffix: "आत्", label: "ablative (-āt)", caseRole: "ablative", teSuffix: " నుండి" },
  { suffix: "आः", label: "nominative/accusative plural (-āḥ)", caseRole: "nominative", teSuffix: "లు" },
  { suffix: "भिः", label: "instrumental plural (-bhiḥ)", caseRole: "instrumental", teSuffix: "లతో" },
  { suffix: "ेण", label: "instrumental (-eṇa)", caseRole: "instrumental", teSuffix: "తో" },
  { suffix: "एन", label: "instrumental (-ena)", caseRole: "instrumental", teSuffix: "తో" },
  { suffix: "ाय", label: "dative (-āya)", caseRole: "dative", teSuffix: " కొరకు" },
  { suffix: "म्", label: "accusative/neuter (-m)", caseRole: "accusative", teSuffix: "ను" },
  { suffix: "ः", label: "nominative (-ḥ)", caseRole: "nominative", teSuffix: "" },
  { suffix: "ं", label: "anusvara (-ṃ)", caseRole: "accusative", teSuffix: "ను" },
  { suffix: "े", label: "locative (-e)", caseRole: "locative", teSuffix: "లో" },
];

function applyTeluguCaseSuffix(baseMeaning: string, teSuffix: string): string {
  const firstMeaning = baseMeaning.split(",")[0].trim();
  if (!teSuffix) return firstMeaning;
  if (firstMeaning.endsWith(teSuffix.trim())) return firstMeaning;
  return `${firstMeaning}${teSuffix}`;
}

function reconstructSovTeluguSentence(words: OfflineResolvedWord[]): string {
  const subjects: string[] = [];
  const modifiers: string[] = [];
  const objects: string[] = [];
  const verbs: string[] = [];
  const particles: string[] = [];

  for (const w of words) {
    const base = (w.teluguMeaning || "").split(",")[0].trim();
    if (!base) continue;
    const note = w.analysisNote || "";
    const role = w.grammaticalRole;

    if (role === "particle") {
      particles.push(base);
    } else if (role === "verb") {
      verbs.push(base);
    } else if (note.includes("accusative")) {
      objects.push(applyTeluguCaseSuffix(base, "ను"));
    } else if (note.includes("locative")) {
      modifiers.push(applyTeluguCaseSuffix(base, "లో"));
    } else if (note.includes("genitive")) {
      modifiers.push(applyTeluguCaseSuffix(base, " యొక్క"));
    } else if (note.includes("instrumental")) {
      modifiers.push(applyTeluguCaseSuffix(base, "తో"));
    } else if (note.includes("ablative")) {
      modifiers.push(applyTeluguCaseSuffix(base, " నుండి"));
    } else if (note.includes("dative")) {
      modifiers.push(applyTeluguCaseSuffix(base, " కొరకు"));
    } else if (note.includes("nominative")) {
      subjects.push(base);
    } else {
      modifiers.push(base);
    }
  }

  const ordered = [...subjects, ...modifiers, ...objects, ...particles, ...verbs].filter(Boolean);
  if (ordered.length === 0) return "";
  const raw = ordered.join(" ").replace(/\s+/g, " ").trim();
  return raw.endsWith(".") || raw.endsWith("।") ? raw : `${raw}.`;
}

function reconstructSovEnglishSentence(words: OfflineResolvedWord[]): string {
  const subjects: string[] = [];
  const objects: string[] = [];
  const modifiers: string[] = [];
  const verbs: string[] = [];
  const particles: string[] = [];

  for (const w of words) {
    const base = w.englishMeaning.split(",")[0].trim();
    if (!base) continue;
    const note = w.analysisNote || "";
    if (w.grammaticalRole === "particle") {
      particles.push(base);
    } else if (w.grammaticalRole === "verb") {
      verbs.push(base);
    } else if (note.includes("accusative")) {
      objects.push(base);
    } else if (note.includes("nominative")) {
      subjects.push(base);
    } else if (note.includes("locative")) {
      modifiers.push(`in ${base}`);
    } else if (note.includes("genitive")) {
      modifiers.push(`of ${base}`);
    } else if (note.includes("instrumental")) {
      modifiers.push(`with ${base}`);
    } else if (note.includes("ablative")) {
      modifiers.push(`from ${base}`);
    } else {
      modifiers.push(base);
    }
  }

  const ordered = [...subjects, ...verbs, ...objects, ...modifiers, ...particles].filter(Boolean);
  if (ordered.length === 0) return "";
  const joined = ordered.join(" ").replace(/\s+/g, " ").trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
}

export function normalizeDevanagariWord(word: string): string {
  return (word || "")
    .replace(/॥[^॥]*॥/g, "")
    .replace(/[।॥,.!?;:'"()\[\]\d०-९\-–—]/g, "")
    .trim();
}

export function tokenizeSanskritShloka(sanskritText: string): string[] {
  const cleaned = (sanskritText || "")
    .replace(/॥[^॥]*॥/g, " ")
    .replace(/[।॥,.!?;:'"()\[\]\d०-९\-–—]/g, " ")
    .trim();
  return cleaned
    .split(/\s+/)
    .map(normalizeDevanagariWord)
    .filter(Boolean);
}

const COMBINED_VOCABULARY: Record<
  string,
  { iast: string; grammaticalRole: string; meaning: string }
> = {
  ...SANSKRIT_VOCABULARY,
  ...EXTRA_VOCABULARY,
};

function lookupSingleStem(token: string): {
  key: string;
  entry: { iast: string; grammaticalRole: string; meaning: string };
  note?: string;
} | null {
  if (COMBINED_VOCABULARY[token]) {
    return { key: token, entry: COMBINED_VOCABULARY[token] };
  }

  // Visarga-to-o sandhi normalization (e.g., रामो -> रामः)
  if (token.endsWith("ो") && token.length > 2) {
    const asVisarga = `${token.slice(0, -1)}ः`;
    const asStem = token.slice(0, -1);
    if (COMBINED_VOCABULARY[asVisarga]) {
      return { key: asVisarga, entry: COMBINED_VOCABULARY[asVisarga], note: "visarga sandhi (-o)" };
    }
    if (COMBINED_VOCABULARY[asStem]) {
      return { key: asStem, entry: COMBINED_VOCABULARY[asStem], note: "nominative sandhi (-o)" };
    }
  }

  // Conservative vibhakti suffix stripping
  for (const rule of VIBHAKTI_RULES) {
    if (token.length > rule.suffix.length + 1 && token.endsWith(rule.suffix)) {
      const stem = token.slice(0, -rule.suffix.length);
      if (COMBINED_VOCABULARY[stem]) {
        return {
          key: stem,
          entry: COMBINED_VOCABULARY[stem],
          note: `vibhakti ${rule.label}`,
        };
      }
    }
  }

  // Conservative compound / enclitic split where both halves exist in COMBINED_VOCABULARY
  for (let i = 2; i <= token.length - 1; i++) {
    const left = token.slice(0, i);
    const right = token.slice(i);
    if (COMBINED_VOCABULARY[left] && (COMBINED_VOCABULARY[right] || PARTICLES.has(right))) {
      return {
        key: left,
        entry: COMBINED_VOCABULARY[left],
        note: `split with particle/stem "${right}"`,
      };
    }
  }

  return null;
}

export function translateSanskritOfflineNlp(
  sanskritText: string,
  targetLanguage: HybridTargetLanguage
): OfflineNlpTranslationResult {
  const tokens = tokenizeSanskritShloka(sanskritText);
  if (tokens.length === 0) {
    return {
      targetLanguage,
      status: "unavailable",
      translationText: "",
      coveragePercent: 0,
      resolvedWords: [],
      unresolvedWords: [],
      provider: OFFLINE_NLP_PROVIDER,
      providerVersion: OFFLINE_NLP_VERSION,
    };
  }

  const clauseTexts = splitShlokaIntoClauseTexts(sanskritText);
  const clauseAnalyses: MorphemeAnalysis[][] =
    clauseTexts.length > 0
      ? clauseTexts.map((ct) =>
          ct
            .split(/\s+/)
            .filter(Boolean)
            .flatMap(splitSandhiTokens)
            .map((tok) => analyzeMorpheme(tok, TELUGU_LEXICON_BY_KEY))
        )
      : [
          tokens
            .flatMap(splitSandhiTokens)
            .map((tok) => analyzeMorpheme(tok, TELUGU_LEXICON_BY_KEY)),
        ];
  const anvaya = reconstructMultiClauseAnvaya(clauseAnalyses);
  const analyses = anvaya.orderedTokens;
  const resolvedWords: OfflineResolvedWord[] = analyses
    .filter((a) => a.resolved && a.englishMeaning)
    .map((a) => ({
      devanagari: a.surfaceToken,
      iast: a.iast,
      grammaticalRole: a.grammaticalRole,
      englishMeaning: a.englishMeaning!,
      teluguMeaning: a.teluguMeaning,
      analysisNote: `${a.karaka} · ${a.vibhakti}${a.sandhiType !== "none" ? ` · ${a.sandhiType}` : ""}`,
    }));
  const unresolvedWords: string[] = anvaya.unresolvedTokens;

  const coveragePercent = Math.round((resolvedWords.length / tokens.length) * 100);

  if (resolvedWords.length === 0) {
    return {
      targetLanguage,
      status: "unavailable",
      translationText: "",
      coveragePercent: 0,
      resolvedWords,
      unresolvedWords,
      provider: OFFLINE_NLP_PROVIDER,
      providerVersion: OFFLINE_NLP_VERSION,
    };
  }

  const hasValidClauseStructure =
    anvaya.hasSubjectOrNominal && anvaya.hasPredicateOrVerb;

  if (targetLanguage === "te") {
    const teParts = resolvedWords
      .map((w) => (w.teluguMeaning ? `${w.devanagari}: ${w.teluguMeaning}` : null))
      .filter((x): x is string => Boolean(x));

    if (teParts.length === 0) {
      return {
        targetLanguage,
        status: "unavailable",
        translationText: "",
        coveragePercent,
        resolvedWords,
        unresolvedWords,
        provider: OFFLINE_NLP_PROVIDER,
        providerVersion: OFFLINE_NLP_VERSION,
      };
    }

    const allHaveTelugu = resolvedWords.every((w) => Boolean(w.teluguMeaning));
    const canGenerateComplete =
      coveragePercent === 100 &&
      unresolvedWords.length === 0 &&
      allHaveTelugu &&
      hasValidClauseStructure &&
      resolvedWords.length >= 2;

    if (canGenerateComplete) {
      const generatedTe = generateTeluguSentence(anvaya);
      if (generatedTe) {
        return {
          targetLanguage,
          status: "generated",
          translationText: generatedTe,
          coveragePercent,
          resolvedWords,
          unresolvedWords,
          provider: OFFLINE_NLP_PROVIDER,
          providerVersion: OFFLINE_NLP_VERSION,
        };
      }
    }

    const status: HybridTranslationStatus = "partial";

    const translationText =
      "పూర్తి తెలుగు వాక్య అనువాదం ఇంకా అందుబాటులో లేదు. స్థానిక సంస్కృత నిఘంటువులో లభించిన పదాల అర్థాలు క్రింద 'Available Word Meanings' విభాగంలో ఇవ్వబడ్డాయి.";

    return {
      targetLanguage,
      status,
      translationText,
      coveragePercent,
      resolvedWords,
      unresolvedWords,
      provider: OFFLINE_NLP_PROVIDER,
      providerVersion: OFFLINE_NLP_VERSION,
    };
  }

  if (
    coveragePercent === 100 &&
    unresolvedWords.length === 0 &&
    hasValidClauseStructure &&
    resolvedWords.length >= 2
  ) {
    const generatedEn = generateEnglishSentence(anvaya);
    if (generatedEn) {
      return {
        targetLanguage,
        status: "generated",
        translationText: generatedEn,
        coveragePercent,
        resolvedWords,
        unresolvedWords,
        provider: OFFLINE_NLP_PROVIDER,
        providerVersion: OFFLINE_NLP_VERSION,
      };
    }
  }

  const status: HybridTranslationStatus = "partial";

  const translationText =
    "Complete English sentence translation is not yet available. Available word meanings from the local lexicon are shown below.";

  return {
    targetLanguage,
    status,
    translationText,
    coveragePercent,
    resolvedWords,
    unresolvedWords,
    provider: OFFLINE_NLP_PROVIDER,
    providerVersion: OFFLINE_NLP_VERSION,
  };
}
