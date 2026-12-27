import { SANSKRIT_VOCABULARY } from "../nlp/shloka-explainer";
import { devanagariToIAST } from "../phase3/iast";

export type KarakaRole =
  | "karta"
  | "karma"
  | "karana"
  | "sampradana"
  | "apadana"
  | "sambandha"
  | "adhikarana"
  | "sambodhana"
  | "kriya"
  | "avyaya"
  | "unknown";

export type GrammaticalNumber = "singular" | "dual" | "plural" | "unspecified";
export type GrammaticalGender = "masculine" | "feminine" | "neuter" | "unspecified";

export interface MorphemeAnalysis {
  surfaceToken: string;
  iast: string;
  stems: string[];
  sandhiType: "none" | "visarga" | "vowel" | "compound_samasa";
  grammaticalRole: string;
  karaka: KarakaRole;
  vibhakti: string;
  number: GrammaticalNumber;
  gender: GrammaticalGender;
  tenseMood?: string;
  person?: "1st" | "2nd" | "3rd";
  isNegation: boolean;
  englishMeaning: string | null;
  teluguMeaning: string | null;
  confidence: number;
  resolved: boolean;
}

export const NEGATION_TOKENS = new Set(["न", "मा", "नहि", "नो", "नैव"]);
export const INDECLINABLE_PARTICLES = new Set([
  "च", "एव", "इति", "तु", "हि", "अपि", "न", "वा", "खलु", "सह", "विना",
  "ततः", "यथा", "तथा", "यदि", "अत्र", "तत्र", "यदा", "तदा", "एवम्",
]);

export const EXTRA_SANSKRIT_LEXICON: Record<
  string,
  { iast: string; grammaticalRole: string; meaning: string; te: string }
> = {
  "हनुमान्": { iast: "hanumān", grammaticalRole: "noun", meaning: "Hanuman", te: "హనుమంతుడు" },
  "सुग्रीव": { iast: "sugrīva", grammaticalRole: "noun", meaning: "Sugriva", te: "సుగ్రీవుడు" },
  "रावण": { iast: "rāvaṇa", grammaticalRole: "noun", meaning: "Ravana", te: "రావణుడు" },
  "विभीषण": { iast: "vibhīṣaṇa", grammaticalRole: "noun", meaning: "Vibhishana", te: "విభీషణుడు" },
  "भरत": { iast: "bharata", grammaticalRole: "noun", meaning: "Bharata", te: "భరతుడు" },
  "दशरथ": { iast: "daśaratha", grammaticalRole: "noun", meaning: "Dasharatha", te: "దశరథుడు" },
  "कौसल्या": { iast: "kausalyā", grammaticalRole: "noun", meaning: "Kausalya", te: "కౌసల్య" },
  "अयोध्या": { iast: "ayodhyā", grammaticalRole: "noun", meaning: "Ayodhya", te: "అయోధ్య" },
  "लङ्का": { iast: "laṅkā", grammaticalRole: "noun", meaning: "Lanka", te: "లంక" },
  "किष्किन्धा": { iast: "kiṣkindhā", grammaticalRole: "noun", meaning: "Kishkindha", te: "కిష్కింధ" },
  "युद्ध": { iast: "yuddha", grammaticalRole: "noun", meaning: "battle, war", te: "యుద్ధము" },
  "बाण": { iast: "bāṇa", grammaticalRole: "noun", meaning: "arrow", te: "బాణము" },
  "शर": { iast: "śara", grammaticalRole: "noun", meaning: "arrow", te: "బాణము" },
  "कीर्तिः": { iast: "kīrtiḥ", grammaticalRole: "noun", meaning: "fame, renown", te: "కీర్తి" },
  "प्रीतिः": { iast: "prītiḥ", grammaticalRole: "noun", meaning: "affection, love", te: "ప్రేమ" },
  "आनन्द": { iast: "ānanda", grammaticalRole: "noun", meaning: "joy, bliss", te: "ఆనందము" },
  "पुण्य": { iast: "puṇya", grammaticalRole: "noun", meaning: "virtue, merit", te: "పుణ్యము" },
  "पाप": { iast: "pāpa", grammaticalRole: "noun", meaning: "sin, wrong", te: "పాపము" },
  "गुरु": { iast: "guru", grammaticalRole: "noun", meaning: "teacher, preceptor", te: "గురువు" },
  "ऋषि": { iast: "ṛṣi", grammaticalRole: "noun", meaning: "seer, sage", te: "ఋషి" },
  "राक्षस": { iast: "rākṣasa", grammaticalRole: "noun", meaning: "rakshasa, demon", te: "రాక్షసుడు" },
  "वानर": { iast: "vānara", grammaticalRole: "noun", meaning: "vanara, monkey", te: "వానరుడు" },
  "मित्र": { iast: "mitra", grammaticalRole: "noun", meaning: "friend", te: "మిత్రుడు" },
  "शत्रु": { iast: "śatru", grammaticalRole: "noun", meaning: "enemy", te: "శత్రువు" },
  "पृथिवी": { iast: "pṛthivī", grammaticalRole: "noun", meaning: "earth", te: "భూమి" },
  "समुद्र": { iast: "samudra", grammaticalRole: "noun", meaning: "ocean", te: "సముద్రము" },
  "पर्वत": { iast: "parvata", grammaticalRole: "noun", meaning: "mountain", te: "పర్వతము" },
  "नदी": { iast: "nadī", grammaticalRole: "noun", meaning: "river", te: "నది" },
  "वृक्ष": { iast: "vṛkṣa", grammaticalRole: "noun", meaning: "tree", te: "చెట్టు" },
  "अग्नि": { iast: "agni", grammaticalRole: "noun", meaning: "fire", te: "అగ్ని" },
  "वायु": { iast: "vāyu", grammaticalRole: "noun", meaning: "wind", te: "వాయువు" },
  "सूर्य": { iast: "sūrya", grammaticalRole: "noun", meaning: "sun", te: "సూర్యుడు" },
  "चन्द्र": { iast: "candra", grammaticalRole: "noun", meaning: "moon", te: "చంద్రుడు" },
  "तस्य": { iast: "tasya", grammaticalRole: "pronoun", meaning: "his, of him", te: "అతని యొక్క" },
  "ततः": { iast: "tataḥ", grammaticalRole: "particle", meaning: "then, thereafter", te: "అటుపిమ్మట" },
  "यथा": { iast: "yathā", grammaticalRole: "particle", meaning: "just as", te: "ఏ విధముగా" },
  "तथा": { iast: "tathā", grammaticalRole: "particle", meaning: "so, thus", te: "ఆ విధముగా" },
  "यदि": { iast: "yadi", grammaticalRole: "particle", meaning: "if", te: "ఒకవేళ" },
  "अत्र": { iast: "atra", grammaticalRole: "particle", meaning: "here", te: "ఇక్కడ" },
  "तत्र": { iast: "tatra", grammaticalRole: "particle", meaning: "there", te: "అక్కడ" },
  "अहम्": { iast: "aham", grammaticalRole: "pronoun", meaning: "I", te: "నేను" },
  "त्वम्": { iast: "tvam", grammaticalRole: "pronoun", meaning: "you", te: "నీవు" },
  "मम": { iast: "mama", grammaticalRole: "pronoun", meaning: "my, of me", te: "నా యొక్క" },
  "तव": { iast: "tava", grammaticalRole: "pronoun", meaning: "your, of you", te: "నీ యొక్క" },
  "भवति": { iast: "bhavati", grammaticalRole: "verb", meaning: "is, becomes", te: "ఉంటుంది, అవుతుంది" },
  "गच्छति": { iast: "gacchati", grammaticalRole: "verb", meaning: "goes", te: "వెళుతున్నాడు" },
  "उवाच": { iast: "uvāca", grammaticalRole: "verb", meaning: "spoke, said", te: "పలికెను" },
  "अब्रवीत्": { iast: "abravīt", grammaticalRole: "verb", meaning: "said, replied", te: "చెప్పెను" },
  "दृष्ट्वा": { iast: "dṛṣṭvā", grammaticalRole: "verb", meaning: "having seen", te: "చూసి" },
  "श्रुत्वा": { iast: "śrutvā", grammaticalRole: "verb", meaning: "having heard", te: "విని" },
  "गत्वा": { iast: "gatvā", grammaticalRole: "verb", meaning: "having gone", te: "వెళ్లి" },
  "स्थितः": { iast: "sthitaḥ", grammaticalRole: "verb", meaning: "stood, remained", te: "నిలిచియున్నాడు" },
  "अस्ति": { iast: "asti", grammaticalRole: "verb", meaning: "is, exists", te: "ఉన్నది" },
  "आसीत्": { iast: "āsīt", grammaticalRole: "verb", meaning: "was", te: "ఉండెను" },
  "करोति": { iast: "karoti", grammaticalRole: "verb", meaning: "does, performs", te: "చేస్తున్నాడు" },
  "पश्यति": { iast: "paśyati", grammaticalRole: "verb", meaning: "sees, beholds", te: "చూస్తున్నాడు" },
  "ददर्श": { iast: "dadarśa", grammaticalRole: "verb", meaning: "saw, beheld", te: "చూసెను" },
  "भविष्यति": { iast: "bhaviṣyati", grammaticalRole: "verb", meaning: "will be, shall become", te: "అవుతుంది" },
  "कृत्वा": { iast: "kṛtvā", grammaticalRole: "verb", meaning: "having done", te: "చేసి" },
  "स": { iast: "sa", grammaticalRole: "pronoun", meaning: "he, that one", te: "అతడు" },
  "सो": { iast: "so", grammaticalRole: "pronoun", meaning: "he, that one", te: "అతడు" },
  "सा": { iast: "sā", grammaticalRole: "pronoun", meaning: "she, that woman", te: "ఆమె" },
  "तत्": { iast: "tat", grammaticalRole: "pronoun", meaning: "that", te: "అది" },
  "तम्": { iast: "tam", grammaticalRole: "pronoun", meaning: "him, that", te: "అతనిని" },
  "तं": { iast: "taṃ", grammaticalRole: "pronoun", meaning: "him, that", te: "అతనిని" },
  "ताम्": { iast: "tām", grammaticalRole: "pronoun", meaning: "her, that", te: "ఆమెను" },
  "ते": { iast: "te", grammaticalRole: "pronoun", meaning: "they, those / to you", te: "వారు" },
  "तेन": { iast: "tena", grammaticalRole: "pronoun", meaning: "by him, therefore", te: "అతని చేత" },
  "तौ": { iast: "tau", grammaticalRole: "pronoun", meaning: "those two", te: "వారిద్దరు" },
  "मे": { iast: "me", grammaticalRole: "pronoun", meaning: "my, to me", te: "నాకు, నా యొక్క" },
  "मया": { iast: "mayā", grammaticalRole: "pronoun", meaning: "by me", te: "నా చేత" },
  "माम्": { iast: "mām", grammaticalRole: "pronoun", meaning: "me", te: "నన్ను" },
  "मां": { iast: "māṃ", grammaticalRole: "pronoun", meaning: "me", te: "నన్ను" },
  "त्वया": { iast: "tvayā", grammaticalRole: "pronoun", meaning: "by you", te: "నీ చేత" },
  "त्वाम्": { iast: "tvām", grammaticalRole: "pronoun", meaning: "you", te: "నిన్ను" },
  "त्वं": { iast: "tvaṃ", grammaticalRole: "pronoun", meaning: "you", te: "నీవు" },
  "अयम्": { iast: "ayam", grammaticalRole: "pronoun", meaning: "this one", te: "ఇతడు" },
  "इदम्": { iast: "idam", grammaticalRole: "pronoun", meaning: "this", te: "ఇది" },
  "एष": { iast: "eṣa", grammaticalRole: "pronoun", meaning: "this one", te: "ఇతడు" },
  "सर्वे": { iast: "sarve", grammaticalRole: "pronoun", meaning: "all", te: "అందరూ" },
  "किम्": { iast: "kim", grammaticalRole: "pronoun", meaning: "what, why", te: "ఏమిటి" },
  "तदा": { iast: "tadā", grammaticalRole: "particle", meaning: "then, at that time", te: "అప్పుడు" },
  "ततो": { iast: "tato", grammaticalRole: "particle", meaning: "then, thereafter", te: "అటుపిమ్మట" },
  "अथ": { iast: "atha", grammaticalRole: "particle", meaning: "now, then", te: "అటుపిమ్మట" },
  "इव": { iast: "iva", grammaticalRole: "particle", meaning: "like, as if", te: "వలె" },
  "एवम्": { iast: "evam", grammaticalRole: "particle", meaning: "thus, in this way", te: "ఈ విధముగా" },
  "पुनः": { iast: "punaḥ", grammaticalRole: "particle", meaning: "again", te: "మరల" },
  "वै": { iast: "vai", grammaticalRole: "particle", meaning: "indeed", te: "నిశ్చయముగా" },
  "ह": { iast: "ha", grammaticalRole: "particle", meaning: "indeed", te: "నిశ్చయముగా" },
  "नाम": { iast: "nāma", grammaticalRole: "particle", meaning: "indeed, by name", te: "పేరుగల" },
  "अद्य": { iast: "adya", grammaticalRole: "particle", meaning: "today", te: "ఈ రోజు" },
  "इह": { iast: "iha", grammaticalRole: "particle", meaning: "here, in this world", te: "ఇక్కడ" },
  "प्रति": { iast: "prati", grammaticalRole: "particle", meaning: "towards, regarding", te: "వైపు" },
  "वाक्यम्": { iast: "vākyam", grammaticalRole: "noun", meaning: "words, speech", te: "మాటలు" },
  "वचनम्": { iast: "vacanam", grammaticalRole: "noun", meaning: "words, utterance", te: "మాట" },
  "वचः": { iast: "vacaḥ", grammaticalRole: "noun", meaning: "speech, words", te: "మాట" },
  "रणे": { iast: "raṇe", grammaticalRole: "noun", meaning: "in battle", te: "యుద్ధములో" },
};

const VIBHAKTI_TABLE: Array<{
  suffix: string;
  vibhakti: string;
  karaka: KarakaRole;
  number: GrammaticalNumber;
  gender: GrammaticalGender;
}> = [
  { suffix: "स्य", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "singular", gender: "masculine" },
  { suffix: "एषु", vibhakti: "7th (Saptami)", karaka: "adhikarana", number: "plural", gender: "masculine" },
  { suffix: "आत्", vibhakti: "5th (Panchami)", karaka: "apadana", number: "singular", gender: "masculine" },
  { suffix: "आः", vibhakti: "1st/2nd Plural", karaka: "karta", number: "plural", gender: "masculine" },
  { suffix: "भिः", vibhakti: "3rd Plural", karaka: "karana", number: "plural", gender: "unspecified" },
  { suffix: "ेण", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular", gender: "masculine" },
  { suffix: "एन", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular", gender: "masculine" },
  { suffix: "ाय", vibhakti: "4th (Chaturthi)", karaka: "sampradana", number: "singular", gender: "masculine" },
  { suffix: "आम्", vibhakti: "6th Plural", karaka: "sambandha", number: "plural", gender: "unspecified" },
  { suffix: "म्", vibhakti: "2nd (Dvitiya)", karaka: "karma", number: "singular", gender: "unspecified" },
  { suffix: "ं", vibhakti: "2nd (Anusvara)", karaka: "karma", number: "singular", gender: "unspecified" },
  { suffix: "ः", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular", gender: "masculine" },
  { suffix: "े", vibhakti: "7th (Saptami)", karaka: "adhikarana", number: "singular", gender: "masculine" },
];

const VERB_SUFFIX_RULES: Array<{
  suffix: string;
  tenseMood: string;
  person: "1st" | "2nd" | "3rd";
  number: GrammaticalNumber;
}> = [
  { suffix: "न्ति", tenseMood: "present (lat)", person: "3rd", number: "plural" },
  { suffix: "ति", tenseMood: "present (lat)", person: "3rd", number: "singular" },
  { suffix: "सि", tenseMood: "present (lat)", person: "2nd", number: "singular" },
  { suffix: "मि", tenseMood: "present (lat)", person: "1st", number: "singular" },
  { suffix: "तु", tenseMood: "imperative (lot)", person: "3rd", number: "singular" },
  { suffix: "त्वा", tenseMood: "absolutive (ktva)", person: "3rd", number: "unspecified" },
  { suffix: "तुम्", tenseMood: "infinitive (tumun)", person: "3rd", number: "unspecified" },
];

export function normalizeSanskritDevanagari(text: string): string {
  return (text || "")
    .replace(/॥[^॥]*॥/g, " ")
    .replace(/[।॥,.!?;:'"()\[\]\d०-९\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeIAST(text: string): string {
  return (text || "")
    .replace(/\|+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function splitSandhiTokens(token: string): string[] {
  // Avagraha sandhi: XोऽY -> [Xः, अY], XाऽY -> [Xा, अY]
  if (token.includes("ऽ")) {
    const idx = token.indexOf("ऽ");
    const left = token.slice(0, idx);
    const right = token.slice(idx + 1);
    if (left.length >= 2 && right.length >= 1) {
      const normLeft = left.endsWith("ो") ? `${left.slice(0, -1)}ः` : left;
      return [normLeft, `अ${right}`];
    }
  }
  return [token];
}

export function analyzeMorpheme(
  token: string,
  teLexicon: Record<string, string>
): MorphemeAnalysis {
  const combinedLex = { ...SANSKRIT_VOCABULARY, ...EXTRA_SANSKRIT_LEXICON };
  const isNeg = NEGATION_TOKENS.has(token);
  const iast = devanagariToIAST(token);

  // 1. Direct lexicon lookup
  if (combinedLex[token]) {
    const entry = combinedLex[token];
    const te = EXTRA_SANSKRIT_LEXICON[token]?.te || teLexicon[token] || null;
    const isParticle = INDECLINABLE_PARTICLES.has(token) || entry.grammaticalRole === "particle";
    const isVerb = entry.grammaticalRole === "verb";
    return {
      surfaceToken: token,
      iast: entry.iast || iast,
      stems: [token],
      sandhiType: "none",
      grammaticalRole: isParticle ? "particle" : entry.grammaticalRole,
      karaka: isVerb ? "kriya" : isParticle ? "avyaya" : "karta",
      vibhakti: isParticle ? "indeclinable" : isVerb ? "finite/participle" : "1st (Prathama)",
      number: "singular",
      gender: "unspecified",
      tenseMood: isVerb ? "verbal" : undefined,
      person: isVerb ? "3rd" : undefined,
      isNegation: isNeg,
      englishMeaning: entry.meaning,
      teluguMeaning: te,
      confidence: 0.95,
      resolved: true,
    };
  }

  // 2. Visarga-to-o sandhi (e.g., रामो -> रामः)
  if (token.endsWith("ो") && token.length > 2) {
    const visarga = `${token.slice(0, -1)}ः`;
    const stem = token.slice(0, -1);
    const hitKey = combinedLex[visarga] ? visarga : combinedLex[stem] ? stem : null;
    if (hitKey) {
      const entry = combinedLex[hitKey];
      const te =
        EXTRA_SANSKRIT_LEXICON[hitKey]?.te ||
        EXTRA_SANSKRIT_LEXICON[stem]?.te ||
        teLexicon[hitKey] ||
        teLexicon[stem] ||
        null;
      return {
        surfaceToken: token,
        iast: entry.iast || iast,
        stems: [hitKey],
        sandhiType: "visarga",
        grammaticalRole: entry.grammaticalRole,
        karaka: "karta",
        vibhakti: "1st (Visarga Sandhi -o)",
        number: "singular",
        gender: "masculine",
        isNegation: false,
        englishMeaning: entry.meaning,
        teluguMeaning: te,
        confidence: 0.88,
        resolved: true,
      };
    }
  }

  // 2b. Common epic vowel-sandhi contractions (e.g., चैव = च + एव, नास्ति = न + अस्ति, चापि = च + अपि)
  const SANDHI_PAIRS: Record<string, [string, string]> = {
    "चैव": ["च", "एव"],
    "नास्ति": ["न", "अस्ति"],
    "चापि": ["च", "अपि"],
    "तथैव": ["तथा", "एव"],
    "तत्रापि": ["तत्र", "अपि"],
    "अत्रापि": ["अत्र", "अपि"],
  };
  if (SANDHI_PAIRS[token]) {
    const [left, right] = SANDHI_PAIRS[token];
    const lEntry = combinedLex[left];
    const rEntry = combinedLex[right];
    if (lEntry && rEntry) {
      const lTe = EXTRA_SANSKRIT_LEXICON[left]?.te || teLexicon[left] || null;
      const rTe = EXTRA_SANSKRIT_LEXICON[right]?.te || teLexicon[right] || null;
      return {
        surfaceToken: token,
        iast,
        stems: [left, right],
        sandhiType: "vowel",
        grammaticalRole: "particle",
        karaka: "avyaya",
        vibhakti: "vowel sandhi",
        number: "unspecified",
        gender: "unspecified",
        isNegation: NEGATION_TOKENS.has(left),
        englishMeaning: `${lEntry.meaning.split(",")[0].trim()} ${rEntry.meaning.split(",")[0].trim()}`,
        teluguMeaning:
          lTe && rTe ? `${lTe.split(",")[0].trim()} ${rTe.split(",")[0].trim()}` : null,
        confidence: 0.9,
        resolved: true,
      };
    }
  }

  // 3. Vibhakti suffix analysis
  for (const rule of VIBHAKTI_TABLE) {
    if (token.length > rule.suffix.length + 1 && token.endsWith(rule.suffix)) {
      const stem = token.slice(0, -rule.suffix.length);
      if (combinedLex[stem]) {
        const entry = combinedLex[stem];
        const te = EXTRA_SANSKRIT_LEXICON[stem]?.te || teLexicon[stem] || null;
        return {
          surfaceToken: token,
          iast: entry.iast || iast,
          stems: [stem],
          sandhiType: "none",
          grammaticalRole: entry.grammaticalRole,
          karaka: rule.karaka,
          vibhakti: rule.vibhakti,
          number: rule.number,
          gender: rule.gender,
          isNegation: false,
          englishMeaning: entry.meaning,
          teluguMeaning: te,
          confidence: 0.85,
          resolved: true,
        };
      }
    }
  }

  // 4. Conservative Samasa / Compound splitting (both halves must be known stems)
  for (let i = 2; i <= token.length - 2; i++) {
    const left = token.slice(0, i);
    const right = token.slice(i);
    if (combinedLex[left] && combinedLex[right]) {
      const leftTe = EXTRA_SANSKRIT_LEXICON[left]?.te || teLexicon[left] || null;
      const rightTe = EXTRA_SANSKRIT_LEXICON[right]?.te || teLexicon[right] || null;
      const enCombined = `${combinedLex[left].meaning.split(",")[0].trim()} ${combinedLex[right].meaning.split(",")[0].trim()}`;
      const teCombined =
        leftTe && rightTe
          ? `${leftTe.split(",")[0].trim()} ${rightTe.split(",")[0].trim()}`
          : null;
      return {
        surfaceToken: token,
        iast,
        stems: [left, right],
        sandhiType: "compound_samasa",
        grammaticalRole: "compound_noun",
        karaka: "karta",
        vibhakti: "samasa (compound)",
        number: "singular",
        gender: "unspecified",
        isNegation: false,
        englishMeaning: enCombined,
        teluguMeaning: teCombined,
        confidence: 0.78,
        resolved: true,
      };
    }
  }

  // 5. Verb suffix morphological signature (even if dhatu is unknown, record grammatical role)
  for (const vRule of VERB_SUFFIX_RULES) {
    if (token.length > vRule.suffix.length + 1 && token.endsWith(vRule.suffix)) {
      return {
        surfaceToken: token,
        iast,
        stems: [token.slice(0, -vRule.suffix.length)],
        sandhiType: "none",
        grammaticalRole: "verb",
        karaka: "kriya",
        vibhakti: vRule.tenseMood,
        number: vRule.number,
        gender: "unspecified",
        tenseMood: vRule.tenseMood,
        person: vRule.person,
        isNegation: false,
        englishMeaning: null,
        teluguMeaning: null,
        confidence: 0.4,
        resolved: false,
      };
    }
  }

  return {
    surfaceToken: token,
    iast,
    stems: [],
    sandhiType: "none",
    grammaticalRole: "unknown",
    karaka: "unknown",
    vibhakti: "unknown",
    number: "unspecified",
    gender: "unspecified",
    isNegation: false,
    englishMeaning: null,
    teluguMeaning: null,
    confidence: 0,
    resolved: false,
  };
}
