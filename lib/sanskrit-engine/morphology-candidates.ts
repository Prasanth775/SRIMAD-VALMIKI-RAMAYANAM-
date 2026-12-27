import { devanagariToRomanIAST } from "../transliteration/sanskrit-transliterator";
import { SANSKRIT_VOCABULARY } from "../nlp/shloka-explainer";
import {
  EXTRA_SANSKRIT_LEXICON,
  INDECLINABLE_PARTICLES,
  NEGATION_TOKENS,
} from "../translation/sanskrit-morphology";

export interface MorphCandidate {
  stem: string;
  root?: string;
  pos: "noun" | "verb" | "participle" | "indeclinable" | "pronoun" | "compound";
  vibhakti?: string;
  karaka?: string;
  number?: "singular" | "dual" | "plural" | "unspecified";
  gender?: "masculine" | "feminine" | "neuter" | "unspecified";
  lakara?: string;
  person?: "1st" | "2nd" | "3rd";
  confidence: number;
  rule: string;
}

export interface SandhiCandidate {
  original: string;
  parts: string[];
  sandhiType: "visarga" | "vowel" | "avagraha" | "anusvara" | "samasa";
  confidence: number;
}

export interface TokenUnderstanding {
  surfaceToken: string;
  normalizedToken: string;
  iast: string;
  knownInLexicon: boolean;
  englishMeaning: string | null;
  teluguMeaning: string | null;
  meaningSource: string | null;
  isNegation: boolean;
  morphCandidates: MorphCandidate[];
  sandhiCandidates: SandhiCandidate[];
}

// Verified high-frequency Valmiki Ramayana pronouns, particles, and epic verb forms (with Dhatu roots)
export const EPIC_CORE_GRAMMAR_LEXICON: Record<
  string,
  {
    meaning: string;
    te: string;
    pos: MorphCandidate["pos"];
    root?: string;
    vibhakti?: string;
    karaka?: string;
    lakara?: string;
    person?: MorphCandidate["person"];
    number?: MorphCandidate["number"];
  }
> = {
  "उवाच": { meaning: "spoke, said", te: "పలికెను", pos: "verb", root: "वच् (vac)", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "अब्रवीत्": { meaning: "spoke, addressed", te: "పలికెను", pos: "verb", root: "ब्रू (brū)", lakara: "Lan (Imperfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "प्रोवाच": { meaning: "declared, spoke forth", te: "ప్రవచించెను", pos: "verb", root: "प्र+वच्", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "आह": { meaning: "said, spoke", te: "అనెను", pos: "verb", root: "अह् (ah)", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "ऊचुः": { meaning: "they spoke", te: "వారు పలికిరి", pos: "verb", root: "वच् (vac)", lakara: "Lit (Perfect)", person: "3rd", number: "plural", karaka: "kriya" },
  "ददर्श": { meaning: "saw, beheld", te: "చూసెను", pos: "verb", root: "दृश् (dṛś)", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "जगाम": { meaning: "went, proceeded", te: "వెళ్ళెను", pos: "verb", root: "गम् (gam)", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "जग्मुः": { meaning: "they went", te: "వారు వెళ్ళిరి", pos: "verb", root: "गम् (gam)", lakara: "Lit (Perfect)", person: "3rd", number: "plural", karaka: "kriya" },
  "बभूव": { meaning: "became, was", te: "ఆయెను", pos: "verb", root: "भू (bhū)", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "अभवत्": { meaning: "became, happened", te: "ఆయెను", pos: "verb", root: "भू (bhū)", lakara: "Lan (Imperfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "आसीत्": { meaning: "was, existed", te: "ఉండెను", pos: "verb", root: "अस् (as)", lakara: "Lan (Imperfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "चकार": { meaning: "did, performed, made", te: "చేసెను", pos: "verb", root: "कृ (kṛ)", lakara: "Lit (Perfect)", person: "3rd", number: "singular", karaka: "kriya" },
  "गत्वा": { meaning: "having gone", te: "వెళ్ళి", pos: "participle", root: "गम् (gam)", vibhakti: "gerund (ktva)", karaka: "purvakala_kriya" },
  "दृष्ट्वा": { meaning: "having seen", te: "చూసి", pos: "participle", root: "दृश् (dṛś)", vibhakti: "gerund (ktva)", karaka: "purvakala_kriya" },
  "श्रुत्वा": { meaning: "having heard", te: "విని", pos: "participle", root: "श्रु (śru)", vibhakti: "gerund (ktva)", karaka: "purvakala_kriya" },
  "उक्त्वा": { meaning: "having spoken", te: "పలికి", pos: "participle", root: "वच् (vac)", vibhakti: "gerund (ktva)", karaka: "purvakala_kriya" },
  "कृत्वा": { meaning: "having done", te: "చేసి", pos: "participle", root: "कृ (kṛ)", vibhakti: "gerund (ktva)", karaka: "purvakala_kriya" },
  "ततः": { meaning: "then, thereafter", te: "తరువాత", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "अथ": { meaning: "now, then", te: "అప్పుడు", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "तदा": { meaning: "at that time, then", te: "ఆ సమయమున", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "यदा": { meaning: "when", te: "ఎప్పుడు", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "यदि": { meaning: "if", te: "ఒకవేళ", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "अपि": { meaning: "also, even", te: "కూడా", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "किल": { meaning: "indeed, reportedly", te: "నిశ్చయముగా", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "खलु": { meaning: "indeed, surely", te: "నిజముగా", pos: "indeclinable", vibhakti: "indeclinable", karaka: "avyaya" },
  "सः": { meaning: "he, that one", te: "అతడు", pos: "pronoun", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular" },
  "सा": { meaning: "she, that one", te: "ఆమె", pos: "pronoun", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular" },
  "तत्": { meaning: "that, it", te: "అది", pos: "pronoun", vibhakti: "1st/2nd", karaka: "karta", number: "singular" },
  "अहम्": { meaning: "I", te: "నేను", pos: "pronoun", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular" },
  "त्वम्": { meaning: "you", te: "నీవు", pos: "pronoun", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular" },
  "तस्य": { meaning: "of him, his", te: "అతని యొక్క", pos: "pronoun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "singular" },
  "तेन": { meaning: "by him, through that", te: "అతనిచే", pos: "pronoun", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular" },
  "मम": { meaning: "my, of me", te: "నా యొక్క", pos: "pronoun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "singular" },
  "तव": { meaning: "your, of you", te: "నీ యొక్క", pos: "pronoun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "singular" },
  "सर्वे": { meaning: "all", te: "అందరు", pos: "pronoun", vibhakti: "1st (Prathama)", karaka: "karta", number: "plural" },
  "एषः": { meaning: "this one", te: "ఇతడు", pos: "pronoun", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular" },
  "इदम्": { meaning: "this", te: "ఇది", pos: "pronoun", vibhakti: "1st/2nd", karaka: "karma", number: "singular" },
};

const COMBINED_LEXICON = { ...SANSKRIT_VOCABULARY, ...EXTRA_SANSKRIT_LEXICON };

const INFLECTION_RULES: Array<{
  suffix: string;
  pos: MorphCandidate["pos"];
  vibhakti?: string;
  karaka?: string;
  number?: MorphCandidate["number"];
  gender?: MorphCandidate["gender"];
  lakara?: string;
  person?: MorphCandidate["person"];
  confidence: number;
}> = [
  // Finite verbs (Tinganta)
  { suffix: "िष्यति", pos: "verb", karaka: "kriya", lakara: "Lrt (Future)", person: "3rd", number: "singular", confidence: 0.86 },
  { suffix: "िष्यन्ति", pos: "verb", karaka: "kriya", lakara: "Lrt (Future)", person: "3rd", number: "plural", confidence: 0.86 },
  { suffix: "न्ति", pos: "verb", karaka: "kriya", lakara: "Lat (Present)", person: "3rd", number: "plural", confidence: 0.82 },
  { suffix: "ति", pos: "verb", karaka: "kriya", lakara: "Lat (Present)", person: "3rd", number: "singular", confidence: 0.74 },
  { suffix: "ते", pos: "verb", karaka: "kriya", lakara: "Lat (Atmanepada)", person: "3rd", number: "singular", confidence: 0.72 },
  { suffix: "सि", pos: "verb", karaka: "kriya", lakara: "Lat (Present)", person: "2nd", number: "singular", confidence: 0.74 },
  { suffix: "मि", pos: "verb", karaka: "kriya", lakara: "Lat (Present)", person: "1st", number: "singular", confidence: 0.74 },
  { suffix: "मः", pos: "verb", karaka: "kriya", lakara: "Lat (Present)", person: "1st", number: "plural", confidence: 0.74 },
  { suffix: "तु", pos: "verb", karaka: "kriya", lakara: "Lot (Imperative)", person: "3rd", number: "singular", confidence: 0.76 },
  { suffix: "स्व", pos: "verb", karaka: "kriya", lakara: "Lot (Atmanepada)", person: "2nd", number: "singular", confidence: 0.74 },
  { suffix: "यात्", pos: "verb", karaka: "kriya", lakara: "Vidhilin (Optative)", person: "3rd", number: "singular", confidence: 0.78 },
  { suffix: "ईत्", pos: "verb", karaka: "kriya", lakara: "Lan/Lun (Past)", person: "3rd", number: "singular", confidence: 0.75 },
  { suffix: "अत्", pos: "verb", karaka: "kriya", lakara: "Lan (Imperfect)", person: "3rd", number: "singular", confidence: 0.68 },
  { suffix: "उः", pos: "verb", karaka: "kriya", lakara: "Lit (Perfect)", person: "3rd", number: "plural", confidence: 0.7 },
  // Gerunds / Infinitives / Participles
  { suffix: "त्वा", pos: "participle", karaka: "purvakala_kriya", vibhakti: "gerund (ktva)", number: "unspecified", confidence: 0.84 },
  { suffix: "तुम्", pos: "participle", karaka: "prayojana", vibhakti: "infinitive (tumun)", number: "unspecified", confidence: 0.84 },
  { suffix: "य", pos: "participle", karaka: "purvakala_kriya", vibhakti: "gerund (lyap candidate)", number: "unspecified", confidence: 0.55 },
  { suffix: "तव्य", pos: "participle", karaka: "kriya", vibhakti: "gerundive (tavya)", number: "unspecified", confidence: 0.76 },
  { suffix: "मानः", pos: "participle", karaka: "karta", vibhakti: "1st (shanach)", number: "singular", gender: "masculine", confidence: 0.78 },
  { suffix: "तः", pos: "participle", karaka: "karta", vibhakti: "1st (ktavat/kta)", number: "singular", gender: "masculine", confidence: 0.68 },
  { suffix: "ता", pos: "participle", karaka: "karta", vibhakti: "1st (kta fem)", number: "singular", gender: "feminine", confidence: 0.64 },
  { suffix: "तम्", pos: "participle", karaka: "karma", vibhakti: "2nd/1st (kta)", number: "singular", gender: "neuter", confidence: 0.66 },
  // Noun declensions (Subanta)
  { suffix: "स्य", pos: "noun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "singular", gender: "masculine", confidence: 0.88 },
  { suffix: "स्य", pos: "noun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "singular", gender: "neuter", confidence: 0.85 },
  { suffix: "ाय", pos: "noun", vibhakti: "4th (Chaturthi)", karaka: "sampradana", number: "singular", gender: "masculine", confidence: 0.85 },
  { suffix: "ात्", pos: "noun", vibhakti: "5th (Panchami)", karaka: "apadana", number: "singular", gender: "masculine", confidence: 0.84 },
  { suffix: "आत्", pos: "noun", vibhakti: "5th (Panchami)", karaka: "apadana", number: "singular", gender: "masculine", confidence: 0.84 },
  { suffix: "ेण", pos: "noun", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular", gender: "masculine", confidence: 0.86 },
  { suffix: "ेन", pos: "noun", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular", gender: "masculine", confidence: 0.86 },
  { suffix: "इना", pos: "noun", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular", gender: "masculine", confidence: 0.84 },
  { suffix: "उना", pos: "noun", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "singular", gender: "masculine", confidence: 0.84 },
  { suffix: "भिः", pos: "noun", vibhakti: "3rd (Tritiya)", karaka: "karana", number: "plural", gender: "unspecified", confidence: 0.84 },
  { suffix: "भ्यः", pos: "noun", vibhakti: "4th/5th (Plural)", karaka: "sampradana", number: "plural", gender: "unspecified", confidence: 0.82 },
  { suffix: "ेषु", pos: "noun", vibhakti: "7th (Saptami)", karaka: "adhikarana", number: "plural", gender: "masculine", confidence: 0.88 },
  { suffix: "सु", pos: "noun", vibhakti: "7th (Saptami)", karaka: "adhikarana", number: "plural", gender: "unspecified", confidence: 0.82 },
  { suffix: "षु", pos: "noun", vibhakti: "7th (Saptami)", karaka: "adhikarana", number: "plural", gender: "unspecified", confidence: 0.82 },
  { suffix: "आनां", pos: "noun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "plural", gender: "masculine", confidence: 0.86 },
  { suffix: "आनाम्", pos: "noun", vibhakti: "6th (Shashthi)", karaka: "sambandha", number: "plural", gender: "masculine", confidence: 0.86 },
  { suffix: "आनि", pos: "noun", vibhakti: "1st/2nd (Plural)", karaka: "karma", number: "plural", gender: "neuter", confidence: 0.82 },
  { suffix: "औ", pos: "noun", vibhakti: "1st/2nd (Dual)", karaka: "karta", number: "dual", gender: "masculine", confidence: 0.78 },
  { suffix: "म्", pos: "noun", vibhakti: "2nd (Dvitiya)", karaka: "karma", number: "singular", gender: "masculine", confidence: 0.72 },
  { suffix: "म्", pos: "noun", vibhakti: "1st/2nd (Neuter)", karaka: "karta", number: "singular", gender: "neuter", confidence: 0.65 },
  { suffix: "ः", pos: "noun", vibhakti: "1st (Prathama)", karaka: "karta", number: "singular", gender: "masculine", confidence: 0.76 },
  { suffix: "ाः", pos: "noun", vibhakti: "1st/2nd (Plural)", karaka: "karta", number: "plural", gender: "masculine", confidence: 0.7 },
  { suffix: "े", pos: "noun", vibhakti: "7th (Saptami)", karaka: "adhikarana", number: "singular", gender: "masculine", confidence: 0.68 },
  { suffix: "े", pos: "noun", vibhakti: "1st/2nd (Dual)", karaka: "karta", number: "dual", gender: "feminine", confidence: 0.55 },
];

const EPIC_SANDHI_MAP: Record<string, { parts: string[]; type: SandhiCandidate["sandhiType"] }> = {
  "चैव": { parts: ["च", "एव"], type: "vowel" },
  "नास्ति": { parts: ["न", "अस्ति"], type: "vowel" },
  "चापि": { parts: ["च", "अपि"], type: "vowel" },
  "तथैव": { parts: ["तथा", "एव"], type: "vowel" },
  "तत्रापि": { parts: ["तत्र", "अपि"], type: "vowel" },
  "अत्रापि": { parts: ["अत्र", "अपि"], type: "vowel" },
  "तथेति": { parts: ["तथा", "इति"], type: "vowel" },
  "इत्युक्त्वा": { parts: ["इति", "उक्त्वा"], type: "vowel" },
  "सोऽब्रवीत्": { parts: ["सः", "अब्रवीत्"], type: "avagraha" },
  "कोऽत्र": { parts: ["कः", "अत्र"], type: "avagraha" },
};

export function analyzeTokenCandidates(surfaceToken: string): TokenUnderstanding {
  const normalizedToken = (surfaceToken || "").normalize("NFC").trim();
  const iast = devanagariToRomanIAST(normalizedToken);
  const morphCandidates: MorphCandidate[] = [];
  const sandhiCandidates: SandhiCandidate[] = [];

  let knownInLexicon = false;
  let englishMeaning: string | null = null;
  let teluguMeaning: string | null = null;
  let meaningSource: string | null = null;

  const epicHit = EPIC_CORE_GRAMMAR_LEXICON[normalizedToken];
  if (epicHit) {
    knownInLexicon = true;
    englishMeaning = epicHit.meaning;
    teluguMeaning = epicHit.te;
    meaningSource = "epic_grammar_lexicon";
    morphCandidates.push({
      stem: normalizedToken,
      root: epicHit.root,
      pos: epicHit.pos,
      karaka: epicHit.karaka,
      vibhakti: epicHit.vibhakti,
      lakara: epicHit.lakara,
      person: epicHit.person,
      number: epicHit.number || "unspecified",
      confidence: 0.94,
      rule: "epic_core_grammar",
    });
  }

  const direct = COMBINED_LEXICON[normalizedToken];
  if (direct) {
    knownInLexicon = true;
    englishMeaning = englishMeaning || direct.meaning;
    teluguMeaning = teluguMeaning || EXTRA_SANSKRIT_LEXICON[normalizedToken]?.te || null;
    meaningSource = meaningSource || "local_sanskrit_lexicon";
    const isParticle = INDECLINABLE_PARTICLES.has(normalizedToken) || direct.grammaticalRole === "particle";
    const isVerb = direct.grammaticalRole === "verb";
    morphCandidates.push({
      stem: normalizedToken,
      pos: isParticle ? "indeclinable" : isVerb ? "verb" : "noun",
      karaka: isVerb ? "kriya" : isParticle ? "avyaya" : "karta",
      vibhakti: isParticle ? "indeclinable" : isVerb ? "finite/participle" : "1st (Prathama)",
      number: "singular",
      gender: "unspecified",
      confidence: 0.95,
      rule: "direct_lexicon",
    });
  }

  // Sandhi candidate generation
  if (EPIC_SANDHI_MAP[normalizedToken]) {
    const hit = EPIC_SANDHI_MAP[normalizedToken];
    sandhiCandidates.push({
      original: normalizedToken,
      parts: hit.parts,
      sandhiType: hit.type,
      confidence: 0.92,
    });
  }
  if (normalizedToken.endsWith("श्च") && normalizedToken.length > 3) {
    const base = `${normalizedToken.slice(0, -2)}ः`;
    sandhiCandidates.push({
      original: normalizedToken,
      parts: [base, "च"],
      sandhiType: "visarga",
      confidence: 0.86,
    });
  }
  if ((normalizedToken.endsWith("ंश्च") || normalizedToken.endsWith("ंच")) && normalizedToken.length > 3) {
    const base = normalizedToken.endsWith("ंश्च")
      ? `${normalizedToken.slice(0, -3)}म्`
      : `${normalizedToken.slice(0, -2)}म्`;
    sandhiCandidates.push({
      original: normalizedToken,
      parts: [base, "च"],
      sandhiType: "anusvara",
      confidence: 0.84,
    });
  }
  if (normalizedToken.includes("ऽ")) {
    const idx = normalizedToken.indexOf("ऽ");
    const left = normalizedToken.slice(0, idx);
    const right = `अ${normalizedToken.slice(idx + 1)}`;
    const leftVisarga = left.endsWith("ो") ? `${left.slice(0, -1)}ः` : left;
    sandhiCandidates.push({
      original: normalizedToken,
      parts: [leftVisarga, right],
      sandhiType: "avagraha",
      confidence: 0.85,
    });
  }
  if (normalizedToken.endsWith("ो") && normalizedToken.length > 2) {
    const visarga = `${normalizedToken.slice(0, -1)}ः`;
    sandhiCandidates.push({
      original: normalizedToken,
      parts: [visarga],
      sandhiType: "visarga",
      confidence: 0.78,
    });
    if (!knownInLexicon && COMBINED_LEXICON[visarga]) {
      knownInLexicon = true;
      englishMeaning = COMBINED_LEXICON[visarga].meaning;
      teluguMeaning = EXTRA_SANSKRIT_LEXICON[visarga]?.te || null;
      meaningSource = "visarga_sandhi_lexicon";
    }
  }
  if (normalizedToken.endsWith("ं") && normalizedToken.length > 2) {
    const mForm = `${normalizedToken.slice(0, -1)}म्`;
    sandhiCandidates.push({
      original: normalizedToken,
      parts: [mForm],
      sandhiType: "anusvara",
      confidence: 0.8,
    });
    if (!knownInLexicon && COMBINED_LEXICON[mForm]) {
      knownInLexicon = true;
      englishMeaning = COMBINED_LEXICON[mForm].meaning;
      teluguMeaning = EXTRA_SANSKRIT_LEXICON[mForm]?.te || null;
      meaningSource = "anusvara_sandhi_lexicon";
    }
  }

  // Samasa compound candidate check against known lexicon stems
  if (!knownInLexicon && normalizedToken.length >= 6) {
    for (let splitAt = 3; splitAt <= normalizedToken.length - 3; splitAt++) {
      const left = normalizedToken.slice(0, splitAt);
      const right = normalizedToken.slice(splitAt);
      if (
        (COMBINED_LEXICON[left] || EPIC_CORE_GRAMMAR_LEXICON[left]) &&
        (COMBINED_LEXICON[right] || EPIC_CORE_GRAMMAR_LEXICON[right])
      ) {
        sandhiCandidates.push({
          original: normalizedToken,
          parts: [left, right],
          sandhiType: "samasa",
          confidence: 0.74,
        });
        break;
      }
    }
  }

  // Inflectional candidates (supports both known and unknown stems without guessing meanings)
  for (const rule of INFLECTION_RULES) {
    if (normalizedToken.length > rule.suffix.length + 1 && normalizedToken.endsWith(rule.suffix)) {
      const stem = normalizedToken.slice(0, -rule.suffix.length);
      if (!knownInLexicon && COMBINED_LEXICON[stem]) {
        knownInLexicon = true;
        englishMeaning = COMBINED_LEXICON[stem].meaning;
        teluguMeaning = EXTRA_SANSKRIT_LEXICON[stem]?.te || null;
        meaningSource = "stem_inflection_lexicon";
      }
      morphCandidates.push({
        stem,
        pos: rule.pos,
        vibhakti: rule.vibhakti,
        karaka: rule.karaka,
        number: rule.number,
        gender: rule.gender,
        lakara: rule.lakara,
        person: rule.person,
        confidence: COMBINED_LEXICON[stem] ? Math.min(0.95, rule.confidence + 0.08) : rule.confidence * 0.85,
        rule: `suffix:${rule.suffix}`,
      });
    }
  }

  return {
    surfaceToken,
    normalizedToken,
    iast,
    knownInLexicon,
    englishMeaning,
    teluguMeaning,
    meaningSource,
    isNegation: NEGATION_TOKENS.has(normalizedToken),
    morphCandidates,
    sandhiCandidates,
  };
}
