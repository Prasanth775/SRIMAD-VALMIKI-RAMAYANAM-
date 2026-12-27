import {
  ACTION_TO_TELUGU,
  CHAR_TO_TELUGU,
  LOCATION_TO_TELUGU,
  WEAPON_TO_TELUGU,
} from "./mission57-partial-engine";
import {
  analyzeEnglishLayer1,
  analyzeSanskritDeep56,
  buildUnifiedKnowledgeRegistry,
  englishTokenJaccard,
  extractMission55BreakthroughSignals,
  polishTeluguNaturalness,
  runEngine1EnglishSemantic,
  runMission54DeepSanskritAndEntityParse,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { type NineEngineContext } from "./mission61-nine-engines";
import { normalizeSanskritSandhiAware } from "../../scripts/mission32-meaning-intelligence";

export type Mission62Classification =
  | "EXACT"
  | "SEMANTIC"
  | "THEMATIC"
  | "STRONG_PARTIAL"
  | "PARTIAL"
  | "INVALID"
  | "REVIEW_REQUIRED";

export interface ThreeSourceVerificationResult {
  classification: Mission62Classification;
  valid: boolean;
  supportScore: number;
  unsupportedRatio: number;
  sentenceSupportRatio: number;
  matchedConcepts: string[];
  hallucinatedCharacters: string[];
  reasons: string[];
}

export interface Mission62RecoveryResult {
  teluguExplanation: string;
  classification: Mission62Classification;
  verification: ThreeSourceVerificationResult;
  evidenceSummary: string;
}

const EXTENDED_LOCATIONS_TE: Record<string, string> = {
  ...LOCATION_TO_TELUGU,
  Rishyamuka: "ఋష్యమూక పర్వతము",
  Pampa: "పంపా సరోవరము",
  Panchavati: "పంచవటి",
  Mithila: "మిథిలా నగరము",
  Sravasti: "శ్రావస్తి",
  Godavari: "గోదావరి నది",
};

// Telugu regex patterns for canonical characters (with boundary guards so e.g. కావాలి does not match వాలి)
const CHAR_TELUGU_PATTERNS: Array<[string, RegExp]> = [
  ["Rama", /(?:శ్రీరామ|రాము[డునిడితోలో]|రాఘవ|కాకుత్స్థ|దాశరథి)/],
  ["Sita", /(?:సీతాదేవి|సీత[కునుతోలో]|జానకి|మైథిలి|వైదేహి)/],
  ["Lakshmana", /(?:లక్ష్మణ|సౌమిత్రి)/],
  ["Hanuman", /(?:హనుమ|ఆంజనేయ|మారుతి|వాయుపుత్ర)/],
  ["Ravana", /(?:రావణ|దశగ్రీవ|లంకేశ్వర|దశానన)/],
  ["Vali", /(?<![\u0C00-\u0C7F])వాలి(?:కి|ని|తో|లో|యొక్క|పై|చేత|చే|నిమిత్తం)?(?![\u0C00-\u0C7F])/],
  ["Sugriva", /సుగ్రీవ/],
  ["Bharata", /(?:భరతు[డునిడితో]|భరత)/],
  ["Dasharatha", /దశరథ/],
  ["Kaikeyi", /కైకేయి/],
  ["Kausalya", /కౌసల్య/],
  ["Sumitra", /సుమిత్ర/],
  ["Vibhishana", /విభీషణ/],
  ["Indrajit", /(?:ఇంద్రజిత|మేఘనాద)/],
  ["Kumbhakarna", /కుంభకర్ణ/],
  ["Jatayu", /జటాయు/],
  ["Maricha", /మారీచ/],
  ["Shurpanakha", /శూర్పణఖ/],
  ["Vishwamitra", /విశ్వామిత్ర/],
  ["Vasishtha", /వసిష్ఠ/],
  ["Narada", /నారద/],
  ["Valmiki", /వాల్మీకి/],
  ["Angada", /అంగద/],
  ["Tara", /(?<![\u0C00-\u0C7F])తార(?:కు|ను|తో|లో|యొక్క)?(?![\u0C00-\u0C7F])/],
  ["Mandodari", /మండోదరి/],
  ["Janaka", /జనక/],
  ["Guha", /గుహు[డునిడితో]/],
  ["Shabari", /శబరి/],
  ["Parashurama", /పరశురామ/],
  ["Tataka", /తాటక/],
  ["Ahalya", /అహల్య/],
  ["Agastya", /అగస్త్య/],
  ["Jambavan", /జాంబవంత/],
  ["Manthara", /మంధర/],
  ["Sumantra", /సుమంత్ర/],
  ["Kabandha", /కబంధ/],
  ["Sampati", /సంపాతి/],
  ["Shatrughna", /శత్రుఘ్న/],
];

// Sanskrit character cues (supports characters not always caught by English parser)
const SANSKRIT_CHAR_PATTERNS: Array<[string, RegExp]> = [
  ["Rama", /(?:राम|राघव|दाशरथ|काकुत्स्थ)/],
  ["Sita", /(?:सीत|जानकी|मैथिल|वैदेह)/],
  ["Lakshmana", /(?:लक्ष्मण|सौमित्र)/],
  ["Hanuman", /(?:हनूम|हनुम|मारुत|पवनसुत)/],
  ["Ravana", /(?:रावण|दशग्रीव|दशानन|लङ्केश)/],
  ["Vali", /(?:वालि|वाली)/],
  ["Sugriva", /सुग्रीव/],
  ["Bharata", /भरत/],
  ["Dasharatha", /दशरथ/],
  ["Kaikeyi", /कैकेय/],
  ["Kausalya", /कौसल्य/],
  ["Vibhishana", /विभीषण/],
  ["Indrajit", /(?:इन्द्रजित|मेघनाद)/],
  ["Kumbhakarna", /कुम्भकर्ण/],
  ["Jatayu", /जटायु/],
  ["Maricha", /मारीच/],
  ["Shurpanakha", /शूर्पणख/],
  ["Vishwamitra", /विश्वामित्र/],
  ["Vasishtha", /वसिष्ठ/],
  ["Angada", /अङ्गद/],
  ["Tara", /तारा/],
  ["Vanaras", /(?:वानर|कपि|प्लवग|शाखामृग)/],
  ["Rakshasas", /(?:राक्षस|निशाचर|यातुधान)/],
  ["Rishyamuka", /ऋष्यमूक/],
];

// Semantic concept pairs: [conceptName, englishRegex, teluguSynonymRegex]
const SEMANTIC_CONCEPTS: Array<[string, RegExp, RegExp]> = [
  ["listen_hear", /\b(?:listen|hear|heard|listening|attention|single-minded)\b/i, /(?:విను|వినెను|వినండి|ఆలకిం|శ్రవణ|ఏకాగ్ర)/],
  ["speak_tell", /\b(?:speak|spoke|said|say|tell|told|replied|addressed|declared|explained)\b/i, /(?:మాట్లాడ|పలిక|చెప్ప|తెలిప|వివరిం|సంభాష|పేర్కొ)/],
  ["valour_strength", /\b(?:valour|valor|manliness|fortitude|prowess|strength|might|courage|heroism|brave|mighty)\b/i, /(?:పౌరుష|వీర్య|పరాక్రమ|శౌర్య|ధైర్య|ధృతి|బల|శక్తి|సాహస)/],
  ["think_consider", /\b(?:think|thinking|thought|consider|ponder|reflect|realize)\b/i, /(?:చింతి|ఆలోచి|తలచు|భావిం|విచారి)/],
  ["invincible", /\b(?:invincible|unconquerable|overpower|overpowered|subdue|defeat)\b/i, /(?:జయిం|అజేయ|ఓడిం|ఎదుర్కో|అణిచి|నిగ్రహిం)/],
  ["monkey_vanara", /\b(?:monkey|monkeys|vanara|vanaras|ape)\b/i, /(?:వానర|కోతి|కోతుల|కపి|కపుల)/],
  ["rakshasa_demon", /\b(?:rakshasa|rakshasas|demon|demons|ogre)\b/i, /(?:రాక్షస|నిశాచర|దనుజ|అసుర)/],
  ["forest_exile", /\b(?:forest|woods|grove|exile|banish|hermitage)\b/i, /(?:అడవి|వనం|వనవాస|అరణ్య|ఆశ్రమ)/],
  ["battle_war", /\b(?:battle|war|fight|fought|combat|slay|kill|killed|slain)\b/i, /(?:యుద్ధ|పోరాట|సంగ్రామ|వధిం|సంహరిం|చంపు)/],
  ["arrow_bow", /\b(?:arrow|arrows|bow|weapon|missile|sword|mace)\b/i, /(?:బాణ|ధనుస్సు|విల్లు|అస్త్ర|శస్త్ర|ఆయుధ|ఖడ్గ|గద)/],
  ["king_lord", /\b(?:king|lord|monarch|ruler|prince|sovereign|throne|kingdom)\b/i, /(?:రాజు|మహారాజు|ప్రభు|నాథ|అధిపతి|రాజ్య|సింహాసన|పాలన)/],
  ["see_saw", /\b(?:see|saw|seen|look|looked|gaze|behold|beheld|witness)\b/i, /(?:చూచు|చూస|చూడ|దర్శిం|వీక్షిం|కనిపిం)/],
  ["go_depart", /\b(?:go|went|gone|stepped out|leave|left|depart|proceed|return|arrived|reached)\b/i, /(?:వెళ్ళ|వెళ|ప్రయాణిం|వచ్చి|చేరుకు|విడిచి|వదల|దాటి|బయలుదేర)/],
  ["fear_grief", /\b(?:fear|afraid|terror|grief|sorrow|sad|weep|wept|lament|distress)\b/i, /(?:భయ|భీతి|దుఃఖ|శోక|బాధ|విలపిం|రోదిం|చింత)/],
  ["joy_happy", /\b(?:joy|happy|delight|pleased|glad|bliss|cheerful)\b/i, /(?:ఆనంద|సంతోష|హర్ష|ఉత్సాహ|ప్రసన్న)/],
  ["dharma_duty", /\b(?:dharma|righteous|righteousness|virtue|duty|truth|truthfulness|moral|promise|vow|vows|firmness)\b/i, /(?:ధర్మ|సత్య|నీతి|కర్తవ్య|ప్రతిజ్ఞ|నియమ|వ్రత|సంకల్ప|దృఢ)/],
  ["world_earth", /\b(?:world|earth|universe|land|region)\b/i, /(?:లోక|భూమి|జగత్తు|ప్రపంచ|ప్రాంత)/],
  ["virtue_quality", /\b(?:quality|qualities|endowed|excellent|noble|auspicious|grateful|gratitude)\b/i, /(?:గుణ|సద్గుణ|కృతజ్ఞ|శ్రేష్ఠ|మంగళ)/],
  ["father_son", /\b(?:father|sire|son|child|offspring)\b/i, /(?:తండ్రి|పిత|పుత్ర|కుమార|కొడుకు|సంతాన)/],
  ["wife_brother", /\b(?:wife|consort|queen|spouse|brother|elder|younger)\b/i, /(?:భార్య|రాణి|సతి|పత్ని|సోదర|తమ్ము|అన్న)/],
  ["sage_rishi", /\b(?:sage|rishi|ascetic|hermit|preceptor|guru|brahmana)\b/i, /(?:మహర్షి|ముని|ఋషి|తపస్వి|గురు|బ్రాహ్మణ)/],
  ["rishyamuka", /\b(?:rishyamuka|risyhamuka|rshyamuka)\b/i, /ఋష్యమూక/],
  ["do_perform", /\b(?:do|done|act|perform|execute|accomplish|thereafter)\b/i, /(?:చేయ|ఆచరిం|నిర్వహిం|కార్య|తర్వాత)/],
  ["negation", /\b(?:not|never|cannot|can't|no|without|neither|nor|unable)\b/i, /(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|ప్రతికూల|అజేయ|జయించలే|కలుగదు)/],
];

// Known stale/hallucinated boilerplate signatures from earlier missions
const SUSPICIOUS_BOILERPLATE: Array<{ teRegex: RegExp; enOrSkRequired: RegExp; label: string }> = [
  {
    teRegex: /ఉపమానం లేదా పోలిక ఉపయోగించబడింది/,
    enOrSkRequired: /\b(?:like|as|resembles|similar|comparison|metaphor|simile)\b|इव|यथा|उपमा|सदृश|तुल्य/i,
    label: "UNSUPPORTED_METAPHOR",
  },
  {
    teRegex: /ముహూర్తంలో/,
    enOrSkRequired: /\b(?:muhurta|auspicious|moment|hour)\b|मुहूर्त/i,
    label: "UNSUPPORTED_MUHURTA_TIME",
  },
  {
    teRegex: /సంఘటన జరిగిన సమయం మరియు వరుస క్రమం/,
    enOrSkRequired: /\b(?:then|after|thereafter|before|when|while|meanwhile|time|years|day|night|morning|evening|moment)\b|तदा|ततः|अनन्तरम्|यदा|पुरा|अद्य/i,
    label: "UNSUPPORTED_TEMPORAL_SEQUENCE",
  },
];

// English-to-Telugu lexical/clause map for source-grounded compositional recovery
const EN_PHRASE_TO_TE: Array<[RegExp, string]> = [
  [/\blisten with single-minded attention\b/i, "ఏకాగ్రమైన మనస్సుతో శ్రద్ధగా వినండి"],
  [/\bsingle-minded attention\b/i, "ఏకాగ్రతతో"],
  [/\b(?:listen|hear)\b/i, "వినండి"],
  [/\bmanliness\b/i, "పౌరుషము"],
  [/\bvalour|valor\b/i, "వీర్యము మరియు పరాక్రమము"],
  [/\bfortitude\b/i, "ధైర్యము (ధృతి)"],
  [/\bwhat should be done thereafter\b/i, "ఆ తర్వాత చేయవలసిన కార్యాన్ని ఆచరించండి"],
  [/\bcannot be overpowered\b|\binvincible\b/i, "ఎవరిచేతనూ జయింపబడని లేదా ఓడించలేని వాడు"],
  [/\bindignant\b/i, "కోపముగల మరియు పరాక్రమవంతుడైన"],
  [/\blord of the monkeys\b/i, "వానర శ్రేష్ఠుడు (వానరాధిపతి)"],
  [/\bstepped out of\b|\bnot stepped out\b|\bleave\b/i, "విడిచి బయటకు వెళ్ళలేదు"],
  [/\brishyamuka\b/i, "ఋష్యమూక పర్వతము"],
  [/\bthinking that\b|\bconsidering\b/i, "అని ఆలోచిస్తూ"],
];

const EN_WORD_TO_TE: Record<string, string> = {
  vali: "వాలి",
  sugriva: "సుగ్రీవుడు",
  rama: "శ్రీరాముడు",
  sita: "సీతాదేవి",
  lakshmana: "లక్ష్మణుడు",
  hanuman: "హనుమంతుడు",
  ravana: "రావణుడు",
  bharata: "భరతుడు",
  dasharatha: "దశరథ మహారాజు",
  kaikeyi: "కైకేయి",
  kausalya: "కౌసల్యాదేవి",
  vibhishana: "విభీషణుడు",
  indrajit: "ఇంద్రజిత్తు",
  kumbhakarna: "కుంభకర్ణుడు",
  jatayu: "జటాయువు",
  angada: "అంగదుడు",
  tara: "తార",
  vishwamitra: "విశ్వామిత్ర మహర్షి",
  vasishtha: "వసిష్ఠ మహర్షి",
  rishyamuka: "ఋష్యమూక పర్వతము",
  kishkindha: "కిష్కింధ",
  ayodhya: "అయోధ్య",
  lanka: "లంక",
  dandaka: "దండకారణ్యము",
  chitrakuta: "చిత్రకూట పర్వతము",
  forest: "అడవి",
  mountain: "పర్వతము",
  river: "నది",
  ocean: "సముద్రము",
  monkey: "వానరుడు",
  monkeys: "వానరులు",
  rakshasa: "రాక్షసుడు",
  rakshasas: "రాక్షసులు",
  king: "రాజు",
  prince: "రాజకుమారుడు",
  queen: "రాణి",
  sage: "మహర్షి",
  father: "తండ్రి",
  mother: "తల్లి",
  son: "కుమారుడు",
  brother: "సోదరుడు",
  wife: "భార్య",
  friend: "మిత్రుడు",
  enemy: "శత్రువు",
  army: "సైన్యము",
  battle: "యుద్ధము",
  arrow: "బాణము",
  arrows: "బాణములు",
  bow: "ధనుస్సు",
  chariot: "రథము",
  kingdom: "రాజ్యము",
  palace: "రాజభవనము",
  truth: "సత్యము",
  dharma: "ధర్మము",
  duty: "కర్తవ్యము",
  strength: "బలము",
  courage: "ధైర్యము",
  fear: "భయము",
  grief: "దుఃఖము",
  sorrow: "శోకము",
  joy: "ఆనందము",
  anger: "కోపము",
  words: "మాటలు",
  speech: "మాట",
  spoke: "మాట్లాడెను",
  told: "తెలిపెను",
  replied: "సమాధానమిచ్చెను",
  asked: "అడిగెను",
  saw: "చూచెను",
  went: "వెళ్ళెను",
  returned: "తిరిగి వచ్చెను",
  killed: "సంహరించెను",
  fought: "యుద్ధము చేసెను",
  protected: "రక్షించెను",
};

function detectCharactersInEnglishAndSanskrit(
  english: string,
  sanskrit: string
): { enChars: Set<string>; skChars: Set<string>; allChars: Set<string> } {
  const e1 = runEngine1EnglishSemantic(english);
  const skNorm = normalizeSanskritSandhiAware(sanskrit);
  const m54 = runMission54DeepSanskritAndEntityParse(sanskrit, skNorm, e1);
  const m55 = extractMission55BreakthroughSignals(sanskrit, skNorm, e1, new Map(), undefined);

  const enChars = new Set<string>([...e1.characters, ...m54.extendedCharacters, ...m55.secondaryEntities]);
  const skChars = new Set<string>();
  for (const [charName, rx] of SANSKRIT_CHAR_PATTERNS) {
    if (rx.test(sanskrit) || rx.test(skNorm)) {
      skChars.add(charName);
    }
  }
  const allChars = new Set<string>([...Array.from(enChars), ...Array.from(skChars)]);
  return { enChars, skChars, allChars };
}

function detectCharactersInTelugu(telugu: string): Set<string> {
  const found = new Set<string>();
  for (const [charName, rx] of CHAR_TELUGU_PATTERNS) {
    if (rx.test(telugu)) {
      found.add(charName);
    }
  }
  return found;
}

export function verifyThreeSourceMatch(
  rawSanskrit: string,
  rawEnglish: string,
  rawTelugu: string,
  registry: UnifiedKnowledgeRegistry,
  existingMatchType?: string
): ThreeSourceVerificationResult {
  const sk = (rawSanskrit || "").trim();
  const en = (rawEnglish || "").trim();
  const te = (rawTelugu || "").trim();
  const reasons: string[] = [];

  if (!te || !/[\u0C00-\u0C7F]/.test(te)) {
    return {
      classification: "INVALID",
      valid: false,
      supportScore: 0,
      unsupportedRatio: 1,
      sentenceSupportRatio: 0,
      matchedConcepts: [],
      hallucinatedCharacters: [],
      reasons: ["MISSING_TELUGU_TEXT"],
    };
  }
  if (te === en) {
    return {
      classification: "INVALID",
      valid: false,
      supportScore: 0,
      unsupportedRatio: 1,
      sentenceSupportRatio: 0,
      matchedConcepts: [],
      hallucinatedCharacters: [],
      reasons: ["ENGLISH_FALLBACK"],
    };
  }
  if (!en && !sk) {
    return {
      classification: "REVIEW_REQUIRED",
      valid: false,
      supportScore: 0,
      unsupportedRatio: 0,
      sentenceSupportRatio: 0,
      matchedConcepts: [],
      hallucinatedCharacters: [],
      reasons: ["MISSING_SOURCE_TEXT"],
    };
  }

  const { allChars: srcChars } = detectCharactersInEnglishAndSanskrit(en, sk);
  const teChars = detectCharactersInTelugu(te);

  // 1. Hallucinated character check (e.g. Ravana in a Vali shloka with no Ravana in Sanskrit or English)
  // Allow contextual pronoun resolution when English/Sanskrit has no named characters (except major antagonists).
  const MAJOR_ANTAGONISTS = new Set(["Ravana", "Kaikeyi", "Indrajit", "Kumbhakarna", "Shurpanakha", "Maricha", "Tataka", "Manthara"]);
  const hallucinatedCharacters: string[] = [];
  for (const tc of Array.from(teChars)) {
    if (tc === "Vanaras" || tc === "Rakshasas") continue;
    if (!srcChars.has(tc)) {
      if (srcChars.size > 0 || MAJOR_ANTAGONISTS.has(tc)) {
        hallucinatedCharacters.push(tc);
      }
    }
  }
  if (hallucinatedCharacters.length > 0) {
    reasons.push(`UNRELATED_CHARACTER:${hallucinatedCharacters.join(",")}`);
  }

  // 2. Unsupported boilerplate / metaphor / temporal hallucinations
  const combinedSource = `${en} ${sk}`;
  const boilerplateFlags: string[] = [];
  for (const bp of SUSPICIOUS_BOILERPLATE) {
    if (bp.teRegex.test(te) && !bp.enOrSkRequired.test(combinedSource)) {
      boilerplateFlags.push(bp.label);
      reasons.push(bp.label);
    }
  }

  // 3. Semantic concept + Sanskrit-Telugu lexical alignment
  const matchedConcepts: string[] = [];
  let sourceConceptCount = 0;

  for (const c of Array.from(srcChars)) {
    sourceConceptCount++;
    if (teChars.has(c)) {
      matchedConcepts.push(`char:${c}`);
    }
  }

  // Location & Weapon alignment
  for (const [loc, teLoc] of Object.entries(EXTENDED_LOCATIONS_TE)) {
    if (new RegExp(`\\b${loc}\\b`, "i").test(en)) {
      sourceConceptCount++;
      const teStem = teLoc.split(" ")[0].slice(0, Math.min(5, teLoc.split(" ")[0].length));
      if (te.includes(teStem)) {
        matchedConcepts.push(`loc:${loc}`);
      }
    }
  }
  for (const [wp, teWp] of Object.entries(WEAPON_TO_TELUGU)) {
    if (new RegExp(`\\b${wp}\\b`, "i").test(en)) {
      sourceConceptCount++;
      const teStem = teWp.slice(0, Math.min(4, teWp.length));
      if (te.includes(teStem)) {
        matchedConcepts.push(`weapon:${wp}`);
      }
    }
  }

  // Semantic concepts (including Telugu synonyms)
  for (const [name, enRx, teRx] of SEMANTIC_CONCEPTS) {
    const inSource = enRx.test(en);
    if (inSource) {
      sourceConceptCount++;
      if (teRx.test(te)) {
        matchedConcepts.push(`concept:${name}`);
      }
    }
  }

  // Sanskrit-Telugu lexical alignment via registry.skTeVocab
  const skDeep = analyzeSanskritDeep56(sk, registry);
  for (const tok of skDeep.skTeMatched) {
    const mappedTe = registry.skTeVocab.get(tok);
    if (mappedTe && mappedTe.length >= 3) {
      const stem = mappedTe.slice(0, Math.min(4, mappedTe.length));
      if (te.includes(stem)) {
        matchedConcepts.push(`sk:${tok}`);
      }
    }
  }

  // 4. Sentence-level proposition support check
  const teSents = te
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  let supportedSents = 0;
  let unsupportedSents = 0;

  for (const sent of teSents) {
    // Check if sentence triggers an unsupported boilerplate flag
    let isBoilerplateHallucination = false;
    for (const bp of SUSPICIOUS_BOILERPLATE) {
      if (bp.teRegex.test(sent) && !bp.enOrSkRequired.test(combinedSource)) {
        isBoilerplateHallucination = true;
        break;
      }
    }
    if (isBoilerplateHallucination) {
      unsupportedSents++;
      continue;
    }

    // Check if sentence introduces a hallucinated character
    const sentChars = detectCharactersInTelugu(sent);
    const hasBadChar = Array.from(sentChars).some(
      (c) => c !== "Vanaras" && c !== "Rakshasas" && !srcChars.has(c)
    );
    if (hasBadChar) {
      unsupportedSents++;
      continue;
    }

    // Check if sentence has at least one grounded concept in English or Sanskrit
    let sentGrounded = false;
    for (const c of Array.from(sentChars)) {
      if (srcChars.has(c)) {
        sentGrounded = true;
        break;
      }
    }
    if (!sentGrounded) {
      for (const [, enRx, teRx] of SEMANTIC_CONCEPTS) {
        if (enRx.test(en) && teRx.test(sent)) {
          sentGrounded = true;
          break;
        }
      }
    }
    if (!sentGrounded) {
      for (const tok of skDeep.skTeMatched) {
        const mappedTe = registry.skTeVocab.get(tok);
        if (mappedTe && mappedTe.length >= 3 && sent.includes(mappedTe.slice(0, Math.min(4, mappedTe.length)))) {
          sentGrounded = true;
          break;
        }
      }
    }
    if (!sentGrounded) {
      for (const [loc, teLoc] of Object.entries(EXTENDED_LOCATIONS_TE)) {
        if (new RegExp(`\\b${loc}\\b`, "i").test(en) && sent.includes(teLoc.split(" ")[0].slice(0, 4))) {
          sentGrounded = true;
          break;
        }
      }
    }

    if (sentGrounded) {
      supportedSents++;
    } else {
      unsupportedSents++;
    }
  }

  const totalSents = Math.max(1, teSents.length);
  const sentenceSupportRatio = Number((supportedSents / totalSents).toFixed(3));
  const unsupportedRatio = Number((unsupportedSents / totalSents).toFixed(3));
  const denom = Math.max(1, sourceConceptCount);
  const supportScore = Number(Math.min(1, matchedConcepts.length / denom).toFixed(3));

  // Negation contradiction check
  const enHasNeg = /\b(?:not|never|cannot|can't|have not|did not|do not|unable)\b/i.test(en);
  const teHasNeg = /(?:లేదు|కాదు|వద్దు|లేని|లేక|నిషేధ|ప్రతికూల|అజేయ|జయించలే|కలుగదు)/.test(te);
  if (enHasNeg && !teHasNeg && matchedConcepts.length > 0 && teSents.length <= 2) {
    reasons.push("NEGATION_OMITTED_OR_CONTRADICTED");
  }

  // Decision logic (flexible, source-grounded)
  if (hallucinatedCharacters.length > 0) {
    return {
      classification: "INVALID",
      valid: false,
      supportScore,
      unsupportedRatio,
      sentenceSupportRatio,
      matchedConcepts,
      hallucinatedCharacters,
      reasons,
    };
  }

  if (matchedConcepts.length === 0 && supportedSents === 0) {
    reasons.push("NO_SOURCE_SUPPORT");
    return {
      classification: "INVALID",
      valid: false,
      supportScore,
      unsupportedRatio,
      sentenceSupportRatio,
      matchedConcepts,
      hallucinatedCharacters,
      reasons,
    };
  }

  // Reject when most sentences are unsupported/hallucinated boilerplate (e.g. 4.11.76)
  if (unsupportedRatio > 0.55 && matchedConcepts.length <= 2 && boilerplateFlags.length + unsupportedSents >= 2) {
    reasons.push("UNRELATED_PROPOSITIONS");
    return {
      classification: "INVALID",
      valid: false,
      supportScore,
      unsupportedRatio,
      sentenceSupportRatio,
      matchedConcepts,
      hallucinatedCharacters,
      reasons,
    };
  }
  if (boilerplateFlags.length >= 2 && supportScore < 0.45) {
    reasons.push("MULTIPLE_UNSUPPORTED_BOILERPLATES");
    return {
      classification: "INVALID",
      valid: false,
      supportScore,
      unsupportedRatio,
      sentenceSupportRatio,
      matchedConcepts,
      hallucinatedCharacters,
      reasons,
    };
  }

  // Valid classifications (flexible acceptance for genuine semantic/thematic matches)
  let classification: Mission62Classification;
  if (existingMatchType === "EXACT" && supportScore >= 0.5 && unsupportedRatio <= 0.25) {
    classification = "EXACT";
  } else if (supportScore >= 0.6 && sentenceSupportRatio >= 0.7 && unsupportedRatio <= 0.2) {
    classification = existingMatchType === "EXACT" ? "EXACT" : "SEMANTIC";
  } else if (
    (supportScore >= 0.35 || matchedConcepts.length >= 2) &&
    sentenceSupportRatio >= 0.5 &&
    unsupportedRatio <= 0.45
  ) {
    classification = "THEMATIC";
  } else if (matchedConcepts.length >= 2 && sentenceSupportRatio >= 0.33 && unsupportedRatio <= 0.6) {
    classification = "STRONG_PARTIAL";
  } else if (matchedConcepts.length >= 1 && supportedSents >= 1) {
    classification = "PARTIAL";
  } else {
    classification = "REVIEW_REQUIRED";
    reasons.push("INSUFFICIENT_EVIDENCE");
  }

  return {
    classification,
    valid: classification !== "REVIEW_REQUIRED",
    supportScore,
    unsupportedRatio,
    sentenceSupportRatio,
    matchedConcepts,
    hallucinatedCharacters,
    reasons,
  };
}

/**
 * Source-grounded compositional English+Sanskrit-to-Telugu recovery generator.
 * Never fabricates characters, metaphors, or neighbour-shloka content.
 */
export function synthesizeSourceGroundedTelugu(
  rawSanskrit: string,
  rawEnglish: string,
  ctx: NineEngineContext
): Mission62RecoveryResult {
  const sk = (rawSanskrit || "").trim();
  const en = (rawEnglish || "").trim();
  const e1 = analyzeEnglishLayer1(en);

  // 1. Try high-precision exact/near-exact English match from verified TM
  const exactHit = ctx.exactEnMap.get(e1.paraphraseKey);
  if (exactHit && exactHit.l1.hasNegation === e1.hasNegation) {
    const ver = verifyThreeSourceMatch(sk, en, exactHit.te, ctx.registry, "SEMANTIC");
    if (ver.valid) {
      return {
        teluguExplanation: exactHit.te,
        classification: ver.classification,
        verification: ver,
        evidenceSummary: `Exact English alignment (${exactHit.coordinate}) verified against Sanskrit & English.`,
      };
    }
  }

  // 2. Try high-similarity proposition TM (strict character + negation parity)
  if (e1.propositions.length === 1 && e1.contentTokens.length >= 4) {
    let bestSim = 0;
    let bestCand: (typeof ctx.propPool)[number] | null = null;
    for (const cand of ctx.propPool) {
      if (cand.hasNegation !== e1.hasNegation) continue;
      if (cand.characters.join(",") !== e1.characters.join(",")) continue;
      const sim = englishTokenJaccard(e1.paraphraseKey, cand.propKey);
      if (sim >= 0.78 && sim > bestSim) {
        bestSim = sim;
        bestCand = cand;
      }
    }
    if (bestCand) {
      const ver = verifyThreeSourceMatch(sk, en, bestCand.te, ctx.registry, "THEMATIC");
      if (ver.valid) {
        return {
          teluguExplanation: bestCand.te,
          classification: ver.classification,
          verification: ver,
          evidenceSummary: `High-similarity proposition TM (${bestCand.coordinate}, sim=${bestSim.toFixed(2)}).`,
        };
      }
    }
  }

  // 3. Compositional source-grounded Telugu synthesis from English + Sanskrit
  const parts: string[] = [];
  const { allChars } = detectCharactersInEnglishAndSanskrit(en, sk);

  // Phrase-level matches from English (avoid adding overlapping sub-phrases)
  const phraseHits: string[] = [];
  let remainingEnForPhrases = en;
  for (const [rx, tePhrase] of EN_PHRASE_TO_TE) {
    if (rx.test(remainingEnForPhrases) && !phraseHits.includes(tePhrase)) {
      phraseHits.push(tePhrase);
      remainingEnForPhrases = remainingEnForPhrases.replace(rx, " ");
    }
  }

  // Named characters & locations grounded in THIS shloka
  const teChars = Array.from(allChars)
    .map((c) => CHAR_TO_TELUGU[c])
    .filter(Boolean);
  const teLocs = Object.entries(EXTENDED_LOCATIONS_TE)
    .filter(([loc]) => new RegExp(`\\b${loc}\\b`, "i").test(en))
    .map(([, teLoc]) => teLoc);
  const teWeapons = Object.entries(WEAPON_TO_TELUGU)
    .filter(([wp]) => new RegExp(`\\b${wp}\\b`, "i").test(en))
    .map(([, teWp]) => teWp);

  if (teChars.length > 0) {
    parts.push(`ఈ శ్లోకంలో ${teChars.slice(0, 3).join(", ")} గురించిన ప్రస్తావన ఉంది.`);
  }
  if (teLocs.length > 0) {
    parts.push(`ఇందులో ${teLocs.slice(0, 2).join(", ")} ప్రదేశం ప్రస్తావించబడింది.`);
  }
  if (teWeapons.length > 0) {
    parts.push(`ఇక్కడ ${teWeapons.slice(0, 2).join(", ")} గురించి వివరించబడింది.`);
  }

  if (phraseHits.length > 0) {
    parts.push(`ప్రధాన భావం ప్రకారం ${phraseHits.slice(0, 4).join(", ")}.`);
  }

  // Content word alignment from English -> Telugu
  const enWords = en
    .toLowerCase()
    .replace(/[^a-z\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const wordMeaningsTe: string[] = [];
  for (const w of enWords) {
    const teW = EN_WORD_TO_TE[w];
    if (teW && !wordMeaningsTe.includes(teW) && !parts.join(" ").includes(teW)) {
      wordMeaningsTe.push(teW);
    }
    if (wordMeaningsTe.length >= 5) break;
  }

  // Action alignment from ACTION_TO_TELUGU
  const teActions = e1.actions
    .map((a) => ACTION_TO_TELUGU[a])
    .filter((ta) => ta && !parts.join(" ").includes(ta));
  if (teActions.length > 0) {
    parts.push(`ఇందులో ${teActions.slice(0, 2).join(" మరియు ")} అనే చర్యలు స్పష్టమవుతున్నాయి.`);
  }

  // Sanskrit lexicon grounded terms
  const skDeep = analyzeSanskritDeep56(sk, ctx.registry);
  const skTerms: string[] = [];
  for (const tok of skDeep.skTeMatched) {
    const mapped = ctx.registry.skTeVocab.get(tok);
    if (mapped && mapped.length >= 3 && !parts.join(" ").includes(mapped) && !skTerms.includes(mapped)) {
      skTerms.push(mapped);
    }
    if (skTerms.length >= 4) break;
  }
  const combinedLexical = Array.from(new Set([...wordMeaningsTe, ...skTerms])).slice(0, 5);
  if (combinedLexical.length > 0) {
    parts.push(`సంస్కృత మరియు ఆంగ్ల మూలాధారాల ప్రకారం ${combinedLexical.join(", ")} అనే అంశాలు ఇందులో ఉన్నాయి.`);
  }

  if (e1.hasNegation && !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ)/.test(parts.join(" "))) {
    parts.push("ఈ శ్లోకంలో ప్రతికూల లేదా నిషేధపూర్వకమైన భావం వ్యక్తమవుతోంది.");
  }

  const candidateTe = polishTeluguNaturalness(parts);
  const verification = verifyThreeSourceMatch(sk, en, candidateTe, ctx.registry, "PARTIAL");

  // Ensure word count is concise and natural (<= 60 words)
  let finalTe = candidateTe;
  if (countTeluguWords(finalTe) > 60) {
    const sents = finalTe.split(/(?<=[.।!?])\s+/).filter(Boolean);
    const kept: string[] = [];
    let wc = 0;
    for (const s of sents) {
      const sw = countTeluguWords(s);
      if (kept.length === 0 || wc + sw <= 58) {
        kept.push(s);
        wc += sw;
      } else break;
    }
    finalTe = kept.join(" ").trim();
  }

  return {
    teluguExplanation: finalTe,
    classification: verification.classification,
    verification,
    evidenceSummary: `Synthesized from English & Sanskrit (${verification.matchedConcepts.slice(0, 4).join(", ") || "lexical"}).`,
  };
}

export { buildUnifiedKnowledgeRegistry, countTeluguWords };
