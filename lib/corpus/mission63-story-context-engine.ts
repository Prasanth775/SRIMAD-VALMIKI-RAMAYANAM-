import {
  ACTION_TO_TELUGU,
  CHAR_TO_TELUGU,
  WEAPON_TO_TELUGU,
} from "./mission57-partial-engine";
import {
  analyzeEnglishLayer1,
  analyzeSanskritDeep56,
  polishTeluguNaturalness,
  runEngine1EnglishSemantic,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import {
  verifyThreeSourceMatch,
  type Mission62Classification,
  type ThreeSourceVerificationResult,
} from "./mission62-flexible-match-engine";
import {
  KANDA_TELUGU_NAMES,
  type RamayanaStoryGraph,
  type SargaStoryNode,
  type ShlokaInputRecord,
} from "./mission63-story-graph";

export interface LayerAMeaning {
  primarySentencesTe: string[];
  characters: string[];
  actions: string[];
  matchedTermsTe: string[];
  hasNegation: boolean;
}

export interface LayerBStoryContext {
  sargaNode: SargaStoryNode | null;
  prevCoord: string | null;
  nextCoord: string | null;
  storySentenceTe: string | null;
}

export interface LayerCConversationContext {
  isDialogue: boolean;
  speaker: string | null;
  listener: string | null;
  conversationSentenceTe: string | null;
}

export interface LayerDComposedOutput {
  teluguExplanation: string;
  classification: Mission62Classification;
  verification: ThreeSourceVerificationResult;
  layerA: LayerAMeaning;
  layerB: LayerBStoryContext;
  layerC: LayerCConversationContext;
  wordCount: number;
}

// Expanded English-to-Telugu phrase patterns for Layer A
const LAYER_A_PHRASES: Array<[RegExp, string]> = [
  [/\bmelodious.*chanting|chanting.*verses\b/i, "ఈ కావ్య గానం మరియు శ్లోకాలు ఎంతో మధురంగా ఉన్నాయి"],
  [/\bas if it is happening at the present moment\b/i, "ఎప్పుడో జరిగిన సంఘటనలు కళ్ళముందే జరుగుతున్నట్లుగా వర్ణించబడ్డాయి"],
  [/\bexclaimed the audience\b|\baudience\b/i, "సభలోని శ్రోతలు ఆశ్చర్యంతో ప్రశంసించారు"],
  [/\bchanting of the kavya\b|\bkavya in the assembly\b/i, "జనసమూహంలో రామాయణ కావ్య గానం వినసొంపుగా సాగింది"],
  [/\brejoiced in their mind, heart\b|\bcomforted the sense of hearing\b/i, "ఆ గానం విన్నవారి మనస్సులకు మరియు హృదయాలకు ఎంతో ఆనందాన్ని కలిగించింది"],
  [/\bbroad highway\b|\bstrewn with flowers\b|\bsprinkled with water\b/i, "పుష్పాలతో అలంకరించబడి, నీళ్ళు చల్లబడిన విశాలమైన రాజమార్గంతో నగరం ఎంతో శోభాయమానంగా ఉంది"],
  [/\bcontrol over their senses\b|\bself-?controlled\b/i, "ఇంద్రియ నిగ్రహంతో మరియు ఆత్మసంయమనంతో వ్యవహరించారు"],
  [/\bcharitable and studious\b|\bperformance of their duties\b/i, "నిత్యం తమ ధర్మాలను ఆచరిస్తూ, దానధర్మాలు మరియు వేదాధ్యయనంలో నిమగ్నమయ్యారు"],
  [/\bordered his ministers\b|\bsitting nearby\b/i, "సమీపంలో ఉన్న మంత్రులకు తగిన ఆదేశాలు జారీ చేశారు"],
  [/\bentered the inner apartment\b|\binner apartment\b/i, "ఆ తర్వాత అంతఃపురంలోకి ప్రవేశించారు"],
  [/\blisten with single-minded attention\b/i, "ఏకాగ్రమైన మనస్సుతో శ్రద్ధగా వినండి"],
  [/\bwhat should be done thereafter\b/i, "ఆ తర్వాత చేయవలసిన కార్యాన్ని ఆచరించండి"],
  [/\bcannot be overpowered\b|\binvincible\b/i, "ఎవరిచేతనూ జయింపబడని లేదా ఓడించలేని వాడు"],
  [/\blord of the monkeys\b/i, "వానర శ్రేష్ఠుడు (వానరాధిపతి)"],
  [/\bnot stepped out of\b|\bstepped out of\b/i, "విడిచి బయటకు వెళ్ళలేదు"],
  [/\bfolded hands\b|\bjoined palms\b/i, "వినయంతో చేతులు జోడించి నమస్కరించారు"],
  [/\bfourteen years\b/i, "పద్నాలుగు సంవత్సరాల వనవాస కాలం"],
  [/\bgolden deer\b/i, "మాయా బంగారు జింక"],
  [/\bcrossed the ocean\b|\bleapt across\b/i, "విశాలమైన సముద్రాన్ని దాటారు"],
  [/\bwithout any fear\b|\bfree from fear\b/i, "ఎలాంటి భయం లేకుండా ధైర్యంతో ఉన్నారు"],
  [/\bspoke these words\b|\baddressed thus\b/i, "ఈ విధంగా ముఖ్యమైన మాటలను పలికారు"],
  [/\boverwhelmed with grief\b|\bfilled with sorrow\b/i, "తీవ్రమైన దుఃఖంతో మరియు శోకంతో నిండిపోయారు"],
  [/\bpleased with\b|\bfilled with joy\b/i, "ఎంతో సంతోషించి ప్రసన్నులయ్యారు"],
  [/\brishyamuka\b/i, "ఋష్యమూక పర్వతం గురించి ప్రస్తావించబడింది"],
];

// Rich general English-to-Telugu content word map
const LAYER_A_WORDS: Record<string, string> = {
  chanting: "గానం",
  verses: "శ్లోకాలు",
  melodious: "మధురమైన",
  audience: "శ్రోతలు",
  assembly: "సభ",
  listeners: "వినేవారు",
  mind: "మనస్సు",
  heart: "హృదయం",
  highway: "రాజమార్గం",
  flowers: "పుష్పాలు",
  water: "నీరు",
  splendid: "శోభాయమానమైన",
  brahmins: "బ్రాహ్మణులు",
  duties: "కర్తవ్యాలు",
  senses: "ఇంద్రియాలు",
  charitable: "దానశీలురు",
  studious: "అధ్యయనశీలురు",
  ministers: "మంత్రులు",
  ordered: "ఆదేశించారు",
  entered: "ప్రవేశించారు",
  palace: "రాజభవనం",
  apartment: "అంతఃపురం",
  king: "రాజు",
  prince: "రాజకుమారుడు",
  queen: "రాణి",
  sage: "మహర్షి",
  brahmanas: "బ్రాహ్మణులు",
  citizens: "పౌరులు",
  army: "సైన్యం",
  battle: "యుద్ధం",
  fight: "పోరాటం",
  arrow: "బాణం",
  arrows: "బాణాలు",
  bow: "ధనుస్సు",
  forest: "అడవి",
  mountain: "పర్వతం",
  river: "నది",
  ocean: "సముద్రం",
  city: "నగరం",
  kingdom: "రాజ్యం",
  throne: "సింహాసనం",
  truth: "సత్యం",
  dharma: "ధర్మం",
  righteousness: "ధర్మం",
  virtue: "సద్గుణం",
  qualities: "గుణాలు",
  prowess: "పరాక్రమం",
  valour: "వీర్యం",
  valor: "వీర్యం",
  fortitude: "ధైర్యం",
  manliness: "పౌరుషం",
  courage: "ధైర్యం",
  strength: "బలం",
  father: "తండ్రి",
  mother: "తల్లి",
  son: "కుమారుడు",
  brother: "సోదరుడు",
  wife: "భార్య",
  friend: "మిత్రుడు",
  enemy: "శత్రువు",
  monkey: "వానరుడు",
  monkeys: "వానరులు",
  rakshasa: "రాక్షసుడు",
  rakshasas: "రాక్షసులు",
  gods: "దేవతలు",
  devas: "దేవతలు",
  grief: "దుఃఖం",
  sorrow: "శోకం",
  fear: "భయం",
  joy: "ఆనందం",
  anger: "కోపం",
  boon: "వరం",
  vow: "ప్రతిజ్ఞ",
  sacrifice: "యజ్ఞం",
  chariot: "రథం",
  horses: "గుర్రాలు",
  blessing: "ఆశీర్వాదం",
  rishyamuka: "ఋష్యమూక పర్వతం",
  ayodhya: "అయోధ్య",
  lanka: "లంక",
  kishkindha: "కిష్కింధ",
  dandaka: "దండకారణ్యం",
  chitrakuta: "చిత్రకూట పర్వతం",
};

export function extractLayerAMeaning(
  rawSanskrit: string,
  rawEnglish: string,
  registry: UnifiedKnowledgeRegistry
): LayerAMeaning {
  const en = (rawEnglish || "").trim();
  const sk = (rawSanskrit || "").trim();
  const e1 = runEngine1EnglishSemantic(en);
  const l1 = analyzeEnglishLayer1(en);
  const skDeep = analyzeSanskritDeep56(sk, registry);

  const primarySentencesTe: string[] = [];

  // 1. Named characters in this shloka
  const teChars = e1.characters
    .map((c) => CHAR_TO_TELUGU[c])
    .filter(Boolean);
  if (teChars.length > 0) {
    primarySentencesTe.push(`ఈ శ్లోకంలో ${teChars.slice(0, 3).join(", ")} గురించిన ప్రస్తావన ఉంది.`);
  }

  // 2. Phrase-level matches (with non-overlapping replacement)
  const phraseHits: string[] = [];
  let remEn = en;
  for (const [rx, tePhrase] of LAYER_A_PHRASES) {
    if (rx.test(remEn) && !phraseHits.includes(tePhrase)) {
      phraseHits.push(tePhrase);
      remEn = remEn.replace(rx, " ");
    }
    if (phraseHits.length >= 4) break;
  }
  for (const ph of phraseHits) {
    primarySentencesTe.push(ph.endsWith(".") ? ph : `${ph}.`);
  }

  // 3. Weapons & Actions
  const teWeapons = e1.weapons.map((w) => WEAPON_TO_TELUGU[w]).filter(Boolean);
  if (teWeapons.length > 0) {
    primarySentencesTe.push(`ఇక్కడ ${teWeapons.slice(0, 2).join(", ")} ప్రస్తావించబడ్డాయి.`);
  }
  const teActions = e1.actions
    .map((a) => ACTION_TO_TELUGU[a])
    .filter((ta) => ta && !primarySentencesTe.join(" ").includes(ta));
  if (teActions.length > 0 && phraseHits.length < 2) {
    primarySentencesTe.push(`ఇందులో ${teActions.slice(0, 2).join(" మరియు ")} అనే చర్య స్పష్టమవుతోంది.`);
  }

  // 4. Lexical alignment from English + Sanskrit skTeVocab
  const enTokens = en
    .toLowerCase()
    .replace(/[^a-z\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const matchedTermsTe: string[] = [];
  for (const w of enTokens) {
    const teW = LAYER_A_WORDS[w];
    if (teW && !matchedTermsTe.includes(teW) && !primarySentencesTe.join(" ").includes(teW)) {
      matchedTermsTe.push(teW);
    }
    if (matchedTermsTe.length >= 5) break;
  }
  for (const tok of skDeep.skTeMatched) {
    const mapped = registry.skTeVocab.get(tok);
    if (mapped && mapped.length >= 3 && !matchedTermsTe.includes(mapped) && !primarySentencesTe.join(" ").includes(mapped)) {
      matchedTermsTe.push(mapped);
    }
    if (matchedTermsTe.length >= 6) break;
  }

  if (matchedTermsTe.length > 0 && phraseHits.length === 0) {
    primarySentencesTe.push(`ఇందులో ${matchedTermsTe.slice(0, 5).join(", ")} వంటి అంశాలు స్పష్టంగా వివరించబడ్డాయి.`);
  } else if (matchedTermsTe.length >= 2 && primarySentencesTe.length < 2) {
    primarySentencesTe.push(`ముఖ్యంగా ${matchedTermsTe.slice(0, 4).join(", ")} ప్రస్తావించబడ్డాయి.`);
  }

  if (l1.hasNegation && !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ)/.test(primarySentencesTe.join(" "))) {
    primarySentencesTe.push("ఈ శ్లోకంలో ప్రతికూల లేదా నిషేధపూర్వకమైన భావం వ్యక్తమవుతోంది.");
  }

  return {
    primarySentencesTe,
    characters: e1.characters,
    actions: e1.actions,
    matchedTermsTe,
    hasNegation: l1.hasNegation,
  };
}

export function extractLayerBStoryContext(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph
): LayerBStoryContext {
  const sargaKey = `${record.kanda}.${record.sarga}`;
  const sargaNode = graph.sargas.get(sargaKey) || null;
  const prevCoord = graph.coordToPrev.get(record.coordinate) || null;
  const nextCoord = graph.coordToNext.get(record.coordinate) || null;

  if (!sargaNode) {
    return { sargaNode: null, prevCoord, nextCoord, storySentenceTe: null };
  }

  // Only emit story context that does not contradict the current shloka's characters
  const kandaTe = KANDA_TELUGU_NAMES[record.kanda] || record.kandaName;
  const e1 = runEngine1EnglishSemantic(record.englishExplanation || "");
  const shlokaChars = new Set(e1.characters);

  let storySentenceTe: string;
  if (sargaNode.dominantThemes.length > 0) {
    storySentenceTe = sargaNode.incidentSummaryTe;
  } else if (shlokaChars.size > 0) {
    const firstChar = CHAR_TO_TELUGU[e1.characters[0]];
    storySentenceTe = firstChar
      ? `${kandaTe}లోని ఈ ఘట్టంలో ${firstChar}కు సంబంధించిన కథా సన్నివేశం కొనసాగుతోంది.`
      : sargaNode.incidentSummaryTe;
  } else {
    storySentenceTe = `${kandaTe}లోని సర్గ ${record.sarga}లో వరుస కథా సంఘటనలు జరుగుతున్నాయి.`;
  }

  return {
    sargaNode,
    prevCoord,
    nextCoord,
    storySentenceTe,
  };
}

export function extractLayerCConversationContext(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph
): LayerCConversationContext {
  const en = (record.englishExplanation || "").trim();
  const turn = graph.coordToDialogue.get(record.coordinate);
  const hasDialogueCue =
    Boolean(turn) ||
    /["'‘“]/.test(en) ||
    /\b(?:O king|O Rama|O sage|O lord|listen|hear|I tell|you should)\b/i.test(en);

  if (!hasDialogueCue) {
    return {
      isDialogue: false,
      speaker: null,
      listener: null,
      conversationSentenceTe: null,
    };
  }

  const speaker = turn?.speaker || null;
  const listener = turn?.listener || null;
  const speakerTe = speaker ? CHAR_TO_TELUGU[speaker] : null;
  const listenerTe = listener ? CHAR_TO_TELUGU[listener] : null;

  let conversationSentenceTe: string;
  if (speakerTe && listenerTe && speakerTe !== listenerTe) {
    conversationSentenceTe = `ఈ సంభాషణలో ${speakerTe} ${listenerTe}కు ముఖ్యమైన విషయాన్ని వివరిస్తున్నారు.`;
  } else if (speakerTe) {
    conversationSentenceTe = `ఈ సంభాషణ సందర్భంలో ${speakerTe} తన అభిప్రాయాన్ని లేదా ఉద్దేశాన్ని తెలియజేస్తున్నారు.`;
  } else {
    conversationSentenceTe = "ఈ కథా సంభాషణలో ఈ మాట తదుపరి కార్యాచరణకు మార్గదర్శకంగా ఉంది.";
  }

  return {
    isDialogue: true,
    speaker,
    listener,
    conversationSentenceTe,
  };
}

export function composeStoryConnectedTelugu(
  record: ShlokaInputRecord,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  existingValidTelugu?: string
): LayerDComposedOutput {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();

  const layerA = extractLayerAMeaning(sk, en, registry);
  const layerB = extractLayerBStoryContext(record, graph);
  const layerC = extractLayerCConversationContext(record, graph);

  // Build candidate sentences: Layer A (primary meaning) + Layer B (story context) + Layer C (conversation relevance)
  const sentences: string[] = [];

  if (existingValidTelugu && countTeluguWords(existingValidTelugu) >= 12) {
    sentences.push(
      ...existingValidTelugu
        .split(/(?<=[.।!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    );
  } else {
    sentences.push(...layerA.primarySentencesTe);
  }

  // Add Layer B story context if not already covered and within word budget
  if (layerB.storySentenceTe && countTeluguWords(sentences.join(" ")) < 42) {
    const snippet = layerB.storySentenceTe.slice(0, 18);
    if (!sentences.join(" ").includes(snippet)) {
      sentences.push(layerB.storySentenceTe);
    }
  }

  // Add Layer C conversation context if supported and within word budget
  if (layerC.isDialogue && layerC.conversationSentenceTe && countTeluguWords(sentences.join(" ")) < 46) {
    const snippet = layerC.conversationSentenceTe.slice(0, 18);
    if (!sentences.join(" ").includes(snippet)) {
      sentences.push(layerC.conversationSentenceTe);
    }
  }

  const polished = polishTeluguNaturalness(sentences);
  const sents = polished.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let wc = 0;
  for (const s of sents) {
    const sw = countTeluguWords(s);
    if (kept.length === 0 || wc + sw <= 60) {
      kept.push(s);
      wc += sw;
    } else break;
  }
  const finalTe = kept.join(" ").trim();

  // Verify against 3 sources (with fallback to primary Layer A only if story sentence diluted support)
  let verification = verifyThreeSourceMatch(sk, en, finalTe, registry, record.matchType);
  if (!verification.valid && layerA.primarySentencesTe.length > 0) {
    const primaryOnly = polishTeluguNaturalness(layerA.primarySentencesTe);
    const verPrimary = verifyThreeSourceMatch(sk, en, primaryOnly, registry, record.matchType);
    if (verPrimary.valid) {
      return {
        teluguExplanation: primaryOnly,
        classification: verPrimary.classification,
        verification: verPrimary,
        layerA,
        layerB,
        layerC,
        wordCount: countTeluguWords(primaryOnly),
      };
    }
  }

  return {
    teluguExplanation: finalTe,
    classification: verification.classification,
    verification,
    layerA,
    layerB,
    layerC,
    wordCount: countTeluguWords(finalTe),
  };
}
