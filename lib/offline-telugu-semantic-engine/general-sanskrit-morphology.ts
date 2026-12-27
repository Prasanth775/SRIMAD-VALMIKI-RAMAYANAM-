import type { KnowledgeProvenance } from "./sanskrit-knowledge-base";

export type SanskritGender = "masculine" | "feminine" | "neuter";
export type SanskritNumber = "singular" | "dual" | "plural";
export type SanskritPerson = "1st" | "2nd" | "3rd";
export type SanskritPada = "Parasmaipada" | "Atmanepada" | "Ubhayapada" | "Passive";

export interface GeneralMorphCandidate {
  token: string;
  lemma: string;
  pos: "noun" | "pronoun" | "adjective" | "verb" | "participle" | "indeclinable";
  vibhakti?: number;
  karaka?: "karta" | "karma" | "karana" | "sampradana" | "apadana" | "sambandha" | "adhikarana" | "sambodhana";
  linga?: SanskritGender;
  vachana?: SanskritNumber;
  dhatu?: string;
  gana?: number;
  pada?: SanskritPada;
  purusha?: SanskritPerson;
  lakara?: "Lat" | "Lang" | "Lot" | "Vidhilin" | "Lrit" | "Lit";
  kridantaType?: "ktva" | "lyap" | "tumun" | "kta" | "shatr" | "shanach" | "gerundive";
  upasargas?: string[];
  compoundComponents?: string[];
  contextualMeaningsEn: string[];
  contextualMeaningsTe: string[];
  provenance: KnowledgeProvenance;
  confidence: number;
  reviewStatus: "UNVERIFIED_PROVISIONAL" | "CORPUS_ATTESTED_UNREVIEWED";
  rule: string;
}

export interface GeneralMorphAnalysisResult {
  token: string;
  recognized: boolean;
  ambiguous: boolean;
  primary: GeneralMorphCandidate | null;
  alternatives: GeneralMorphCandidate[];
}

export interface AttestedDhatuEntry {
  dhatu: string;
  gana: number;
  pada: SanskritPada;
  stems: string[];
  meaningsEn: string[];
  meaningsTe: string[];
  provenance: KnowledgeProvenance;
}

export interface AttestedStemEntry {
  stem: string;
  pos: "noun" | "adjective";
  linga: SanskritGender;
  paradigm: "a" | "aa" | "i" | "ii" | "u" | "in" | "an" | "as" | "ri";
  meaningsEn: string[];
  meaningsTe: string[];
  provenance: KnowledgeProvenance;
}

export const ATTESTED_DHATU_LEXICON: AttestedDhatuEntry[] = [
  { dhatu: "गम्", gana: 1, pada: "Parasmaipada", stems: ["गच्छ", "गम", "गमिष्य", "जगाम", "अगच्छ"], meaningsEn: ["go", "approach"], meaningsTe: ["వెళ్ళు", "చేరు"], provenance: "corpus_attested" },
  { dhatu: "भू", gana: 1, pada: "Parasmaipada", stems: ["भव", "भविष्य", "बभूव", "अभव"], meaningsEn: ["be", "become"], meaningsTe: ["అగు", "ఉండు"], provenance: "corpus_attested" },
  { dhatu: "अस्", gana: 2, pada: "Parasmaipada", stems: ["अस्", "आस्", "सन्"], meaningsEn: ["be", "exist"], meaningsTe: ["ఉండు"], provenance: "corpus_attested" },
  { dhatu: "कृ", gana: 8, pada: "Ubhayapada", stems: ["करो", "कुर्व", "कुरु", "करिष्य", "चकार", "क्रिय", "करणीय", "कर्तव्य"], meaningsEn: ["do", "make", "perform"], meaningsTe: ["చేయు"], provenance: "corpus_attested" },
  { dhatu: "वृत्", gana: 1, pada: "Atmanepada", stems: ["वर्त", "वर्तिष्य", "ववृते"], meaningsEn: ["turn", "exist", "proceed"], meaningsTe: ["జరుగు", "వర్తిల్లు"], provenance: "corpus_attested" },
  { dhatu: "वृध्", gana: 1, pada: "Atmanepada", stems: ["वर्ध", "वर्धिष्य", "वृद्ध"], meaningsEn: ["grow", "prosper", "increase"], meaningsTe: ["పెరుగు", "వృద్ధి చెందు"], provenance: "corpus_attested" },
  { dhatu: "धृ", gana: 1, pada: "Ubhayapada", stems: ["धारय", "धर", "धृ"], meaningsEn: ["hold", "bear", "sustain"], meaningsTe: ["ధరించు"], provenance: "corpus_attested" },
  { dhatu: "वध्", gana: 1, pada: "Parasmaipada", stems: ["वध", "वध्य"], meaningsEn: ["slay", "strike"], meaningsTe: ["వధించు"], provenance: "corpus_attested" },
  { dhatu: "दा", gana: 3, pada: "Ubhayapada", stems: ["ददा", "दद्", "दद", "दास्य", "दत्त"], meaningsEn: ["give", "grant"], meaningsTe: ["ఇచ్చు"], provenance: "corpus_attested" },
  { dhatu: "नी", gana: 1, pada: "Ubhayapada", stems: ["नय", "नेष्य", "नीत"], meaningsEn: ["lead", "carry", "bring"], meaningsTe: ["తీసుకొని వెళ్ళు", "తెచ్చు"], provenance: "corpus_attested" },
  { dhatu: "चर्", gana: 1, pada: "Parasmaipada", stems: ["चर", "चरिष्य", "चरित"], meaningsEn: ["move", "roam", "practice"], meaningsTe: ["సంచరించు", "ఆచరించు"], provenance: "corpus_attested" },
  { dhatu: "दृश्", gana: 1, pada: "Parasmaipada", stems: ["पश्य", "द्रक्ष्य", "ददर्श", "दृष्ट"], meaningsEn: ["see", "behold"], meaningsTe: ["చూచు"], provenance: "corpus_attested" },
  { dhatu: "श्रु", gana: 5, pada: "Parasmaipada", stems: ["शृणो", "श्रोष्य", "शुश्राव", "श्रुत"], meaningsEn: ["hear", "listen"], meaningsTe: ["విను"], provenance: "corpus_attested" },
  { dhatu: "वच्", gana: 2, pada: "Parasmaipada", stems: ["वच", "उवाच", "वक्ष्य", "उक्त"], meaningsEn: ["speak", "say"], meaningsTe: ["పలుకు", "చెప్పు"], provenance: "corpus_attested" },
  { dhatu: "हन्", gana: 2, pada: "Parasmaipada", stems: ["हन्", "घ्न", "हत", "जघान"], meaningsEn: ["strike", "slay"], meaningsTe: ["కొట్టు", "వధించు"], provenance: "corpus_attested" },
  { dhatu: "सृज्", gana: 6, pada: "Parasmaipada", stems: ["सृज", "स्रक्ष्य", "सृष्ट"], meaningsEn: ["release", "emit", "create"], meaningsTe: ["విడుచు", "సృష్టించు"], provenance: "corpus_attested" },
  { dhatu: "युज्", gana: 7, pada: "Ubhayapada", stems: ["योजय", "युञ्ज", "युक्त"], meaningsEn: ["join", "yoke", "employ"], meaningsTe: ["కలుపు", "నియోగించు"], provenance: "corpus_attested" },
  { dhatu: "भिद्", gana: 7, pada: "Ubhayapada", stems: ["भिनद्", "भेत्", "भिन्न"], meaningsEn: ["split", "pierce"], meaningsTe: ["ఛేదించు"], provenance: "corpus_attested" },
  { dhatu: "ख्या", gana: 2, pada: "Parasmaipada", stems: ["ख्या", "ख्यात"], meaningsEn: ["tell", "count", "declare"], meaningsTe: ["చెప్పు", "లెక్కించు"], provenance: "corpus_attested" },
  { dhatu: "जीव्", gana: 1, pada: "Parasmaipada", stems: ["जीव", "जीविष्य", "जीवित"], meaningsEn: ["live"], meaningsTe: ["జీవించు"], provenance: "corpus_attested" },
  { dhatu: "युध्", gana: 4, pada: "Atmanepada", stems: ["युध्य", "योत्स्य"], meaningsEn: ["fight", "wage war"], meaningsTe: ["యుద్ధం చేయు"], provenance: "corpus_attested" },
  { dhatu: "त्यज्", gana: 1, pada: "Parasmaipada", stems: ["त्यज", "त्यक्ष्य", "त्यक्त"], meaningsEn: ["abandon", "renounce"], meaningsTe: ["విడిచిపెట్టు"], provenance: "corpus_attested" },
  { dhatu: "रक्ष्", gana: 1, pada: "Parasmaipada", stems: ["रक्ष", "रक्षिष्य", "रक्षित"], meaningsEn: ["protect", "guard"], meaningsTe: ["రక్షించు"], provenance: "corpus_attested" },
];

export const ATTESTED_STEM_LEXICON: Record<string, AttestedStemEntry> = {
  "राम": { stem: "राम", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["Rama"], meaningsTe: ["శ్రీరాముడు"], provenance: "corpus_attested" },
  "धर्म": { stem: "धर्म", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["righteousness", "duty"], meaningsTe: ["ధర్మము"], provenance: "corpus_attested" },
  "राजन्": { stem: "राजन्", pos: "noun", linga: "masculine", paradigm: "an", meaningsEn: ["king"], meaningsTe: ["రాజు"], provenance: "corpus_attested" },
  "तल": { stem: "तल", pos: "noun", linga: "neuter", paradigm: "a", meaningsEn: ["surface", "plane"], meaningsTe: ["తలము"], provenance: "corpus_attested" },
  "भाण्ड": { stem: "भाण्ड", pos: "noun", linga: "neuter", paradigm: "a", meaningsEn: ["vessel", "utensil"], meaningsTe: ["పాత్ర", "సామగ్రి"], provenance: "corpus_attested" },
  "पर्णशाला": { stem: "पर्णशाला", pos: "noun", linga: "feminine", paradigm: "aa", meaningsEn: ["leaf-hut", "hermitage"], meaningsTe: ["పర్ణశాల"], provenance: "corpus_attested" },
  "माया": { stem: "माया", pos: "noun", linga: "feminine", paradigm: "aa", meaningsEn: ["illusion", "mystic power"], meaningsTe: ["మాయ"], provenance: "corpus_attested" },
  "संध्या": { stem: "संध्या", pos: "noun", linga: "feminine", paradigm: "aa", meaningsEn: ["twilight", "juncture"], meaningsTe: ["సంధ్య"], provenance: "corpus_attested" },
  "विघ्न": { stem: "विघ्न", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["obstacle"], meaningsTe: ["విఘ్నము"], provenance: "corpus_attested" },
  "आयास": { stem: "आयास", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["effort", "exertion"], meaningsTe: ["ప్రయాస"], provenance: "corpus_attested" },
  "नाशन": { stem: "नाशन", pos: "adjective", linga: "masculine", paradigm: "a", meaningsEn: ["destroyer"], meaningsTe: ["నాశనము చేయువాడు"], provenance: "corpus_attested" },
  "नरेन्द्र": { stem: "नरेन्द्र", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["king of men"], meaningsTe: ["నరేంద్రుడు"], provenance: "corpus_attested" },
  "तरु": { stem: "तरु", pos: "noun", linga: "masculine", paradigm: "u", meaningsEn: ["tree"], meaningsTe: ["చెట్టు"], provenance: "corpus_attested" },
  "पक्षिन्": { stem: "पक्षिन्", pos: "noun", linga: "masculine", paradigm: "in", meaningsEn: ["bird"], meaningsTe: ["పక్షి"], provenance: "corpus_attested" },
  "तमस्": { stem: "तमस्", pos: "noun", linga: "neuter", paradigm: "as", meaningsEn: ["darkness"], meaningsTe: ["చీకటి"], provenance: "corpus_attested" },
  "पितृ": { stem: "पितृ", pos: "noun", linga: "masculine", paradigm: "ri", meaningsEn: ["father"], meaningsTe: ["తండ్రి"], provenance: "corpus_attested" },
  "वन": { stem: "वन", pos: "noun", linga: "neuter", paradigm: "a", meaningsEn: ["forest"], meaningsTe: ["అడవి"], provenance: "corpus_attested" },
  "लोक": { stem: "लोक", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["world"], meaningsTe: ["లోకము"], provenance: "corpus_attested" },
  "बाण": { stem: "बाण", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["arrow"], meaningsTe: ["బాణము"], provenance: "corpus_attested" },
  "शैल": { stem: "शैल", pos: "noun", linga: "masculine", paradigm: "a", meaningsEn: ["mountain"], meaningsTe: ["పర్వతము"], provenance: "corpus_attested" },
  "तीर्थ": { stem: "तीर्थ", pos: "noun", linga: "neuter", paradigm: "a", meaningsEn: ["sacred place"], meaningsTe: ["తీర్థము"], provenance: "corpus_attested" },
  "बल": { stem: "बल", pos: "noun", linga: "neuter", paradigm: "a", meaningsEn: ["strength", "army"], meaningsTe: ["బలము", "సైన్యము"], provenance: "corpus_attested" },
};

export const IRREGULAR_PARADIGM_TABLE: Record<string, Array<Omit<GeneralMorphCandidate, "token">>> = {
  "राजानः": [{ lemma: "राजन्", pos: "noun", vibhakti: 1, karaka: "karta", linga: "masculine", vachana: "plural", contextualMeaningsEn: ["kings"], contextualMeaningsTe: ["రాజులు"], provenance: "corpus_attested", confidence: 0.95, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "irregular_an_stem_nom_pl" }],
  "राज्ञः": [
    { lemma: "राजन्", pos: "noun", vibhakti: 6, karaka: "sambandha", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["of the king"], contextualMeaningsTe: ["రాజు యొక్క"], provenance: "corpus_attested", confidence: 0.9, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "irregular_an_stem_gen_sg" },
    { lemma: "राजन्", pos: "noun", vibhakti: 5, karaka: "apadana", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["from the king"], contextualMeaningsTe: ["రాజు నుండి"], provenance: "corpus_attested", confidence: 0.85, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "irregular_an_stem_abl_sg" },
  ],
  "राज्ञा": [{ lemma: "राजन्", pos: "noun", vibhakti: 3, karaka: "karana", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["by the king"], contextualMeaningsTe: ["రాజుచే"], provenance: "corpus_attested", confidence: 0.95, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "irregular_an_stem_instr_sg" }],
  "पित्र्": [{ lemma: "पितृ", pos: "noun", vibhakti: 1, karaka: "karta", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["father"], contextualMeaningsTe: ["తండ్రి"], provenance: "corpus_attested", confidence: 0.88, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "ri_stem_ocr_variant" }],
  "पितुः": [
    { lemma: "पितृ", pos: "noun", vibhakti: 6, karaka: "sambandha", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["of father"], contextualMeaningsTe: ["తండ్రి యొక్క"], provenance: "corpus_attested", confidence: 0.91, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "ri_stem_gen_sg" },
    { lemma: "पितृ", pos: "noun", vibhakti: 5, karaka: "apadana", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["from father"], contextualMeaningsTe: ["తండ్రి నుండి"], provenance: "corpus_attested", confidence: 0.86, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "ri_stem_abl_sg" },
  ],
  "आत्मानम्": [{ lemma: "आत्मन्", pos: "noun", vibhakti: 2, karaka: "karma", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["self"], contextualMeaningsTe: ["ఆత్మను"], provenance: "corpus_attested", confidence: 0.95, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "irregular_an_stem_acc_sg" }],
};

export const PRONOUN_PARADIGM_TABLE: Record<string, Array<Omit<GeneralMorphCandidate, "token">>> = {
  "सः": [{ lemma: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["he", "that"], contextualMeaningsTe: ["అతడు"], provenance: "corpus_attested", confidence: 0.96, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_tad_nom_sg" }],
  "सा": [{ lemma: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", linga: "feminine", vachana: "singular", contextualMeaningsEn: ["she", "that"], contextualMeaningsTe: ["ఆమె"], provenance: "corpus_attested", confidence: 0.96, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_tad_fem_nom_sg" }],
  "तम्": [{ lemma: "तद्", pos: "pronoun", vibhakti: 2, karaka: "karma", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["him", "that"], contextualMeaningsTe: ["అతనిని"], provenance: "corpus_attested", confidence: 0.96, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_tad_acc_sg" }],
  "ते": [
    { lemma: "तद्", pos: "pronoun", vibhakti: 1, karaka: "karta", linga: "masculine", vachana: "plural", contextualMeaningsEn: ["they"], contextualMeaningsTe: ["వారు"], provenance: "corpus_attested", confidence: 0.9, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_tad_nom_pl" },
    { lemma: "युष्मद्", pos: "pronoun", vibhakti: 4, karaka: "sampradana", vachana: "singular", contextualMeaningsEn: ["to you", "your"], contextualMeaningsTe: ["నీకు", "నీ యొక్క"], provenance: "corpus_attested", confidence: 0.85, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_yushmad_enclitic" },
  ],
  "तस्य": [{ lemma: "तद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["his", "of him"], contextualMeaningsTe: ["అతని యొక్క"], provenance: "corpus_attested", confidence: 0.96, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_tad_gen_sg" }],
  "तव": [{ lemma: "युष्मद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", vachana: "singular", contextualMeaningsEn: ["your"], contextualMeaningsTe: ["నీ యొక్క"], provenance: "corpus_attested", confidence: 0.97, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_yushmad_gen_sg" }],
  "अहम्": [{ lemma: "अस्मद्", pos: "pronoun", vibhakti: 1, karaka: "karta", vachana: "singular", contextualMeaningsEn: ["I"], contextualMeaningsTe: ["నేను"], provenance: "corpus_attested", confidence: 0.98, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_asmad_nom_sg" }],
  "मम": [{ lemma: "अस्मद्", pos: "pronoun", vibhakti: 6, karaka: "sambandha", vachana: "singular", contextualMeaningsEn: ["my"], contextualMeaningsTe: ["నా యొక్క"], provenance: "corpus_attested", confidence: 0.97, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_asmad_gen_sg" }],
  "त्वाम्": [{ lemma: "युष्मद्", pos: "pronoun", vibhakti: 2, karaka: "karma", vachana: "singular", contextualMeaningsEn: ["you"], contextualMeaningsTe: ["నిన్ను"], provenance: "corpus_attested", confidence: 0.97, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_yushmad_acc_sg" }],
  "एतस्मात्": [{ lemma: "एतद्", pos: "pronoun", vibhakti: 5, karaka: "apadana", linga: "masculine", vachana: "singular", contextualMeaningsEn: ["from this"], contextualMeaningsTe: ["దీని నుండి"], provenance: "corpus_attested", confidence: 0.95, reviewStatus: "CORPUS_ATTESTED_UNREVIEWED", rule: "pronoun_etad_abl_sg" }],
};

export const INDECLINABLE_LEXICON: Record<string, { en: string[]; te: string[] }> = {
  "च": { en: ["and"], te: ["మరియు"] },
  "तु": { en: ["but", "indeed"], te: ["కానీ", "అయితే"] },
  "हि": { en: ["indeed", "for"], te: ["నిశ్చయముగా"] },
  "अपि": { en: ["also", "even"], te: ["కూడా"] },
  "एव": { en: ["only", "indeed"], te: ["మాత్రమే", "నిశ్చయంగా"] },
  "न": { en: ["not"], te: ["కాదు", "లేదు"] },
  "मा": { en: ["do not"], te: ["వద్దు"] },
  "इव": { en: ["like", "as"], te: ["వలె"] },
  "यथा": { en: ["as", "just as"], te: ["యథాప్రకారము"] },
  "तथा": { en: ["so", "likewise"], te: ["ఆ విధముగా"] },
  "अत्र": { en: ["here"], te: ["ఇక్కడ"] },
  "तत्र": { en: ["there"], te: ["అక్కడ"] },
  "सर्वदा": { en: ["always"], te: ["ఎల్లప్పుడూ"] },
  "चेत्": { en: ["if"], te: ["ఒకవేళ"] },
  "अवश्यम्": { en: ["necessarily", "certainly"], te: ["తప్పక"] },
};

const UPASARGAS = ["सम्", "प्र", "वि", "अनु", "अप", "उप", "अभि", "अव", "नि", "उद्", "आ", "प्रति", "अति", "परि", "निस्", "दुस्"];

function karakaForVibhakti(v: number): GeneralMorphCandidate["karaka"] {
  switch (v) {
    case 1: return "karta";
    case 2: return "karma";
    case 3: return "karana";
    case 4: return "sampradana";
    case 5: return "apadana";
    case 6: return "sambandha";
    case 7: return "adhikarana";
    default: return "sambodhana";
  }
}

function stripUpasarga(tok: string): { upasargas: string[]; rest: string } {
  const found: string[] = [];
  let cur = tok;
  for (let pass = 0; pass < 2; pass++) {
    let matched = false;
    for (const u of UPASARGAS) {
      const bare = u.endsWith("्") ? u.slice(0, -1) : u;
      if (cur.startsWith(bare) && cur.length > bare.length + 2) {
        found.push(u);
        cur = cur.slice(bare.length);
        matched = true;
        break;
      }
    }
    if (!matched) break;
  }
  return { upasargas: found, rest: cur };
}

function analyzeSubantaMulti(token: string): GeneralMorphCandidate[] {
  const out: GeneralMorphCandidate[] = [];
  const rules: Array<{
    suffix: string;
    vibhakti: number;
    vachana: SanskritNumber;
    lingas: SanskritGender[];
    altSuffixOnStem?: string;
    rule: string;
  }> = [
    { suffix: "स्य", vibhakti: 6, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_gen_sg" },
    { suffix: "आयाम्", vibhakti: 7, vachana: "singular", lingas: ["feminine"], altSuffixOnStem: "आ", rule: "subanta_aa_loc_sg" },
    { suffix: "ायाम्", vibhakti: 7, vachana: "singular", lingas: ["feminine"], altSuffixOnStem: "ा", rule: "subanta_aa_loc_sg" },
    { suffix: "एषु", vibhakti: 7, vachana: "plural", lingas: ["masculine", "neuter"], rule: "subanta_a_loc_pl" },
    { suffix: "ेषु", vibhakti: 7, vachana: "plural", lingas: ["masculine", "neuter"], rule: "subanta_a_loc_pl" },
    { suffix: "आत्", vibhakti: 5, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_abl_sg" },
    { suffix: "ात्", vibhakti: 5, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_abl_sg" },
    { suffix: "आय", vibhakti: 4, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_dat_sg" },
    { suffix: "ाय", vibhakti: 4, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_dat_sg" },
    { suffix: "ऐः", vibhakti: 3, vachana: "plural", lingas: ["masculine", "neuter"], rule: "subanta_a_instr_pl" },
    { suffix: "ैः", vibhakti: 3, vachana: "plural", lingas: ["masculine", "neuter"], rule: "subanta_a_instr_pl" },
    { suffix: "एन", vibhakti: 3, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_instr_sg" },
    { suffix: "ेन", vibhakti: 3, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_instr_sg" },
    { suffix: "ेण", vibhakti: 3, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_instr_sg" },
    { suffix: "अया", vibhakti: 3, vachana: "singular", lingas: ["feminine"], altSuffixOnStem: "आ", rule: "subanta_aa_instr_sg" },
    { suffix: "या", vibhakti: 3, vachana: "singular", lingas: ["feminine"], altSuffixOnStem: "ा", rule: "subanta_aa_instr_sg" },
    { suffix: "आन्", vibhakti: 2, vachana: "plural", lingas: ["masculine"], rule: "subanta_a_acc_pl" },
    { suffix: "ान्", vibhakti: 2, vachana: "plural", lingas: ["masculine"], rule: "subanta_a_acc_pl" },
    { suffix: "आनाम्", vibhakti: 6, vachana: "plural", lingas: ["masculine", "feminine", "neuter"], rule: "subanta_gen_pl" },
    { suffix: "ानाम्", vibhakti: 6, vachana: "plural", lingas: ["masculine", "feminine", "neuter"], rule: "subanta_gen_pl" },
    { suffix: "े", vibhakti: 7, vachana: "singular", lingas: ["masculine", "neuter"], rule: "subanta_a_loc_sg" },
    { suffix: "े", vibhakti: 1, vachana: "dual", lingas: ["feminine", "neuter"], rule: "subanta_aa_neut_nom_du" },
    { suffix: "ाः", vibhakti: 1, vachana: "plural", lingas: ["masculine", "feminine"], rule: "subanta_nom_pl" },
    { suffix: "ाः", vibhakti: 2, vachana: "plural", lingas: ["feminine"], rule: "subanta_aa_acc_pl" },
    { suffix: "म्", vibhakti: 2, vachana: "singular", lingas: ["masculine", "feminine", "neuter"], rule: "subanta_acc_sg" },
    { suffix: "म्", vibhakti: 1, vachana: "singular", lingas: ["neuter"], rule: "subanta_neut_nom_sg" },
    { suffix: "ः", vibhakti: 1, vachana: "singular", lingas: ["masculine"], rule: "subanta_masc_nom_sg" },
  ];

  for (const r of rules) {
    if (token.endsWith(r.suffix) && token.length > r.suffix.length + 1) {
      const base = token.slice(0, -r.suffix.length);
      const stemCand = r.altSuffixOnStem ? base + r.altSuffixOnStem : base;
      const attested = ATTESTED_STEM_LEXICON[stemCand] || ATTESTED_STEM_LEXICON[base];
      out.push({
        token,
        lemma: attested ? attested.stem : stemCand,
        pos: attested ? attested.pos : "noun",
        vibhakti: r.vibhakti,
        karaka: karakaForVibhakti(r.vibhakti),
        linga: attested ? attested.linga : r.lingas[0],
        vachana: r.vachana,
        contextualMeaningsEn: attested ? attested.meaningsEn : [],
        contextualMeaningsTe: attested ? attested.meaningsTe : [],
        provenance: attested ? "grammatical_inference" : "unverified_hypothesis",
        confidence: attested ? 0.86 : 0.62,
        reviewStatus: "UNVERIFIED_PROVISIONAL",
        rule: r.rule,
      });
    }
  }
  return out;
}

function analyzeTingantaAndKridanta(token: string): GeneralMorphCandidate[] {
  const out: GeneralMorphCandidate[] = [];
  const { upasargas, rest } = stripUpasarga(token);

  const verbEndings: Array<{
    suffix: string;
    lakara: GeneralMorphCandidate["lakara"];
    purusha: SanskritPerson;
    vachana: SanskritNumber;
    pada: SanskritPada;
    rule: string;
  }> = [
    { suffix: "िष्यामि", lakara: "Lrit", purusha: "1st", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lrit_1sg" },
    { suffix: "इष्यामि", lakara: "Lrit", purusha: "1st", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lrit_1sg" },
    { suffix: "िष्यति", lakara: "Lrit", purusha: "3rd", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lrit_3sg" },
    { suffix: "ष्यति", lakara: "Lrit", purusha: "3rd", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lrit_3sg" },
    { suffix: "िष्यन्ति", lakara: "Lrit", purusha: "3rd", vachana: "plural", pada: "Parasmaipada", rule: "tinganta_lrit_3pl" },
    { suffix: "ष्यन्ति", lakara: "Lrit", purusha: "3rd", vachana: "plural", pada: "Parasmaipada", rule: "tinganta_lrit_3pl" },
    { suffix: "यताम्", lakara: "Lot", purusha: "3rd", vachana: "singular", pada: "Passive", rule: "tinganta_passive_lot_3sg" },
    { suffix: "न्ते", lakara: "Lat", purusha: "3rd", vachana: "plural", pada: "Atmanepada", rule: "tinganta_lat_atmane_3pl" },
    { suffix: "ते", lakara: "Lat", purusha: "3rd", vachana: "singular", pada: "Atmanepada", rule: "tinganta_lat_atmane_3sg" },
    { suffix: "स्व", lakara: "Lot", purusha: "2nd", vachana: "singular", pada: "Atmanepada", rule: "tinganta_lot_atmane_2sg" },
    { suffix: "एत", lakara: "Vidhilin", purusha: "3rd", vachana: "singular", pada: "Atmanepada", rule: "tinganta_vidhilin_atmane_3sg" },
    { suffix: "यात्", lakara: "Vidhilin", purusha: "3rd", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_vidhilin_3sg" },
    { suffix: "न्ति", lakara: "Lat", purusha: "3rd", vachana: "plural", pada: "Parasmaipada", rule: "tinganta_lat_3pl" },
    { suffix: "ति", lakara: "Lat", purusha: "3rd", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lat_3sg" },
    { suffix: "मि", lakara: "Lat", purusha: "1st", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lat_1sg" },
    { suffix: "न्तु", lakara: "Lot", purusha: "3rd", vachana: "plural", pada: "Parasmaipada", rule: "tinganta_lot_3pl" },
    { suffix: "त्", lakara: "Lang", purusha: "3rd", vachana: "singular", pada: "Parasmaipada", rule: "tinganta_lang_3sg" },
  ];

  const matchDhatu = (stemPart: string): AttestedDhatuEntry | undefined =>
    ATTESTED_DHATU_LEXICON.find((d) =>
      d.stems.some((s) => stemPart.includes(s) || s.includes(stemPart))
    );

  for (const ve of verbEndings) {
    if (token.endsWith(ve.suffix) && token.length > ve.suffix.length + 1) {
      const stem = rest.slice(0, Math.max(1, rest.length - ve.suffix.length));
      const dhatuHit = matchDhatu(stem) || matchDhatu(rest);
      const isLocativeAnta = ve.suffix === "न्ते" && /(?:न्ते|ान्ते)$/.test(token) && !dhatuHit;
      if (!isLocativeAnta && (dhatuHit || !/(?:इताम्|आनाम्)$/.test(token))) {
        out.push({
          token,
          lemma: dhatuHit ? dhatuHit.dhatu : stem,
          pos: "verb",
          dhatu: dhatuHit?.dhatu,
          gana: dhatuHit?.gana,
          pada: ve.pada,
          purusha: ve.purusha,
          vachana: ve.vachana,
          lakara: ve.lakara,
          upasargas: upasargas.length > 0 ? upasargas : undefined,
          contextualMeaningsEn: dhatuHit ? dhatuHit.meaningsEn : [],
          contextualMeaningsTe: dhatuHit ? dhatuHit.meaningsTe : [],
          provenance: dhatuHit ? "grammatical_inference" : "unverified_hypothesis",
          confidence: Number(((dhatuHit ? 0.88 : 0.65) + ve.suffix.length * 0.002).toFixed(3)),
          reviewStatus: "UNVERIFIED_PROVISIONAL",
          rule: ve.rule,
        });
      }
    }
  }

  // Kridanta gerunds, infinitives, and participles
  if (token.endsWith("त्वा") && token.length >= 4) {
    const dHit = matchDhatu(rest.slice(0, -4)) || matchDhatu(rest);
    out.push({
      token,
      lemma: dHit?.dhatu || token.slice(0, -4),
      pos: "participle",
      kridantaType: "ktva",
      dhatu: dHit?.dhatu,
      gana: dHit?.gana,
      upasargas: upasargas.length > 0 ? upasargas : undefined,
      contextualMeaningsEn: dHit ? dHit.meaningsEn.map((m) => `having ${m}`) : [],
      contextualMeaningsTe: dHit ? dHit.meaningsTe : [],
      provenance: dHit ? "grammatical_inference" : "unverified_hypothesis",
      confidence: dHit ? 0.9 : 0.72,
      reviewStatus: "UNVERIFIED_PROVISIONAL",
      rule: "kridanta_ktva",
    });
  } else if (token.endsWith("तुम्") && token.length >= 4) {
    const dHit = matchDhatu(rest.slice(0, -4)) || matchDhatu(rest);
    out.push({
      token,
      lemma: dHit?.dhatu || token.slice(0, -4),
      pos: "participle",
      kridantaType: "tumun",
      dhatu: dHit?.dhatu,
      gana: dHit?.gana,
      upasargas: upasargas.length > 0 ? upasargas : undefined,
      contextualMeaningsEn: dHit ? dHit.meaningsEn.map((m) => `to ${m}`) : [],
      contextualMeaningsTe: dHit ? dHit.meaningsTe : [],
      provenance: dHit ? "grammatical_inference" : "unverified_hypothesis",
      confidence: dHit ? 0.9 : 0.72,
      reviewStatus: "UNVERIFIED_PROVISIONAL",
      rule: "kridanta_tumun",
    });
  } else if (/(?:न्तम्|न्तं)$/.test(token) && token.length >= 5) {
    const dHit = matchDhatu(rest.slice(0, -5)) || matchDhatu(rest);
    out.push({
      token,
      lemma: dHit?.dhatu || token.slice(0, -5),
      pos: "participle",
      kridantaType: "shatr",
      vibhakti: 2,
      karaka: "karma",
      vachana: "singular",
      dhatu: dHit?.dhatu,
      upasargas: upasargas.length > 0 ? upasargas : undefined,
      contextualMeaningsEn: dHit ? dHit.meaningsEn : [],
      contextualMeaningsTe: dHit ? dHit.meaningsTe : [],
      provenance: dHit ? "grammatical_inference" : "unverified_hypothesis",
      confidence: dHit ? 0.86 : 0.66,
      reviewStatus: "UNVERIFIED_PROVISIONAL",
      rule: "kridanta_shatr_acc_sg",
    });
  } else if (/(?:तव्यः|तव्यम्|अनीयम्|अनीयं)$/.test(token) && token.length >= 6) {
    const dHit = matchDhatu(rest);
    out.push({
      token,
      lemma: dHit?.dhatu || rest,
      pos: "participle",
      kridantaType: "gerundive",
      vibhakti: 1,
      karaka: "karta",
      dhatu: dHit?.dhatu,
      upasargas: upasargas.length > 0 ? upasargas : undefined,
      contextualMeaningsEn: dHit ? dHit.meaningsEn.map((m) => `ought to ${m}`) : [],
      contextualMeaningsTe: dHit ? dHit.meaningsTe : [],
      provenance: dHit ? "grammatical_inference" : "unverified_hypothesis",
      confidence: dHit ? 0.88 : 0.68,
      reviewStatus: "UNVERIFIED_PROVISIONAL",
      rule: "kridanta_gerundive",
    });
  }

  return out;
}

/**
 * Analyzes any Sanskrit token using general multi-paradigm rules without shloka-specific hardcoding.
 * Preserves ambiguity by returning all valid alternative analyses.
 */
export function analyzeGeneralSanskritMorphology(rawToken: string): GeneralMorphAnalysisResult {
  const norm = (rawToken || "").normalize("NFC").replace(/ं$/, "म्").trim();
  if (!norm) {
    return { token: rawToken, recognized: false, ambiguous: false, primary: null, alternatives: [] };
  }

  const candidates: GeneralMorphCandidate[] = [];

  if (INDECLINABLE_LEXICON[norm] || INDECLINABLE_LEXICON[rawToken]) {
    const ind = INDECLINABLE_LEXICON[norm] || INDECLINABLE_LEXICON[rawToken];
    candidates.push({
      token: rawToken,
      lemma: norm,
      pos: "indeclinable",
      contextualMeaningsEn: ind.en,
      contextualMeaningsTe: ind.te,
      provenance: "corpus_attested",
      confidence: 0.96,
      reviewStatus: "CORPUS_ATTESTED_UNREVIEWED",
      rule: "indeclinable_lexicon",
    });
  }

  if (PRONOUN_PARADIGM_TABLE[norm] || PRONOUN_PARADIGM_TABLE[rawToken]) {
    const list = PRONOUN_PARADIGM_TABLE[norm] || PRONOUN_PARADIGM_TABLE[rawToken];
    for (const item of list) candidates.push({ token: rawToken, ...item });
  }

  if (IRREGULAR_PARADIGM_TABLE[norm] || IRREGULAR_PARADIGM_TABLE[rawToken]) {
    const list = IRREGULAR_PARADIGM_TABLE[norm] || IRREGULAR_PARADIGM_TABLE[rawToken];
    for (const item of list) candidates.push({ token: rawToken, ...item });
  }

  // Direct bare stem / compound member check
  if (ATTESTED_STEM_LEXICON[norm]) {
    const st = ATTESTED_STEM_LEXICON[norm];
    candidates.push({
      token: rawToken,
      lemma: st.stem,
      pos: st.pos,
      linga: st.linga,
      contextualMeaningsEn: st.meaningsEn,
      contextualMeaningsTe: st.meaningsTe,
      provenance: "corpus_attested",
      confidence: 0.92,
      reviewStatus: "CORPUS_ATTESTED_UNREVIEWED",
      rule: "attested_bare_stem",
    });
  }

  // Compound internal stem recovery (when >= 8 chars and no direct hit)
  if (candidates.length === 0 && norm.length >= 8) {
    const matchedStems = Object.keys(ATTESTED_STEM_LEXICON).filter(
      (st) => st.length >= 3 && norm.includes(st)
    );
    if (matchedStems.length >= 2) {
      candidates.push({
        token: rawToken,
        lemma: matchedStems.join("+"),
        pos: "noun",
        compoundComponents: matchedStems,
        contextualMeaningsEn: matchedStems.flatMap((s) => ATTESTED_STEM_LEXICON[s].meaningsEn.slice(0, 1)),
        contextualMeaningsTe: matchedStems.flatMap((s) => ATTESTED_STEM_LEXICON[s].meaningsTe.slice(0, 1)),
        provenance: "grammatical_inference",
        confidence: 0.78,
        reviewStatus: "UNVERIFIED_PROVISIONAL",
        rule: "compound_internal_stem_decomposition",
      });
    }
  }

  candidates.push(...analyzeTingantaAndKridanta(norm));
  candidates.push(...analyzeSubantaMulti(norm));

  candidates.sort((a, b) => b.confidence - a.confidence);
  const distinctKeys = new Set(candidates.map((c) => `${c.pos}|${c.vibhakti || ""}|${c.lakara || ""}`));

  return {
    token: rawToken,
    recognized: candidates.length > 0,
    ambiguous: distinctKeys.size > 1,
    primary: candidates[0] || null,
    alternatives: candidates.slice(1),
  };
}
