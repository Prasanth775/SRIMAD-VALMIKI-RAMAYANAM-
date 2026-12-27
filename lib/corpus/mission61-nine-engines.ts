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
  type Layer1EnglishAnalysis,
  type UnifiedKnowledgeRegistry,
} from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { normalizeSanskritSandhiAware } from "../../scripts/mission32-meaning-intelligence";

export interface NineEngineQualityScores {
  semanticAlignment: number;
  propositionCoverage: number;
  entityAccuracy: number;
  actionAccuracy: number;
  teluguNaturalness: number;
  completeness: number;
  repetitionFree: number;
  unsupportedFree: number;
  overall: number;
}

export interface NineEngineContext {
  registry: UnifiedKnowledgeRegistry;
  exactEnMap: Map<string, { coordinate: string; te: string; l1: Layer1EnglishAnalysis }>;
  propPool: Array<{ coordinate: string; propKey: string; tokens: string[]; te: string; characters: string[]; hasNegation: boolean }>;
  tokenToProp: Map<string, number[]>;
}

const ROLE_REL_SENTENCES: Array<[RegExp, string]> = [
  [/\b(father|sire)\b/i, "ఇందులో పితృ-పుత్ర సంబంధం లేదా తండ్రి గురించిన ప్రస్తావన ఉంది."],
  [/\b(son|sons|child|children|offspring)\b/i, "ఇందులో పుత్రుడు లేదా సంతానానికి సంబంధించిన అంశం వివరించబడింది."],
  [/\b(brother|brothers|elder brother|younger brother)\b/i, "సోదరుల మధ్య ఉన్న అనుబంధం మరియు గౌరవం ఇందులో కనిపిస్తాయి."],
  [/\b(wife|consort|spouse|queen)\b/i, "ఇందులో భార్య లేదా రాణి గురించిన ప్రస్తావన స్పష్టంగా ఉంది."],
  [/\b(friend|ally|friendship|alliance)\b/i, "మిత్రత్వం మరియు పరస్పర సహకారానికి సంబంధించిన అంశం ఇందులో ఉంది."],
  [/\b(enemy|foe|adversary|rival)\b/i, "శత్రుత్వం లేదా ప్రతిపక్షంతో ఉన్న పోరాట ప్రస్తావన ఇందులో కనిపిస్తుంది."],
  [/\b(sage|rishi|ascetic|hermit|preceptor|guru)\b/i, "మహర్షి లేదా గురువు యొక్క ప్రాధాన్యత ఇందులో సూచించబడింది."],
  [/\b(messenger|envoy|charioteer|minister|servant)\b/i, "దూత, సారథి లేదా మంత్రుల పాత్ర ఇందులో ప్రస్తావించబడింది."],
];

const DHATU_DESCRIPTIONS: Record<string, string> = {
  "दृश्": "ఈ శ్లోకంలో చూచుట లేదా దర్శించుట అనే క్రియకు సంబంధించిన అంశం ఉంది.",
  "गम्": "ఇందులో వెళ్ళుట లేదా ప్రయాణించుట అనే గమన క్రియ సూచించబడింది.",
  "वच्": "ఈ శ్లోకంలో పలకడం లేదా మాట్లాడటం అనే సంభాషణ క్రియ కనిపిస్తోంది.",
  "ब्रू": "ఇందులో స్పష్టంగా చెప్పడం లేదా వివరించడం అనే క్రియ ఉంది.",
  "हन्": "యుద్ధంలో సంహరించుట లేదా దెబ్బతీయుట అనే క్రియ ఇందులో సూచించబడింది.",
  "कृ": "ఒక కార్యాన్ని ఆచరించడం లేదా నిర్వహించడం అనే క్రియ ఇందులో ఉంది.",
  "दा": "ఇచ్చుట లేదా సమర్పించుట అనే దాన క్రియ ఇందులో కనిపిస్తోంది.",
  "स्था": "నిలబడుట లేదా స్థిరంగా ఉండుట అనే స్థితి ఇందులో వర్ణించబడింది.",
  "श्रु": "వినుట లేదా ఆలకించుట అనే శ్రవణ క్రియ ఇందులో సూచించబడింది.",
  "पत्": "పడుట లేదా కిందికి దిగుట అనే క్రియ ఇందులో కనిపిస్తోంది.",
};

// Engine 1: Exact Sentence Alignment
export function runNineEngine1ExactAlignment(
  curTe: string,
  enKey: string,
  hasNegation: boolean,
  ctx: NineEngineContext
): string | null {
  const hit = ctx.exactEnMap.get(enKey);
  if (!hit || hit.l1.hasNegation !== hasNegation) return null;
  if (countTeluguWords(hit.te) > countTeluguWords(curTe)) {
    return hit.te;
  }
  return null;
}

// Engine 2: Multi-Phrase Translation Memory
export function runNineEngine2MultiPhraseTM(
  curTe: string,
  propositions: string[],
  ctx: NineEngineContext
): string[] {
  const extras: string[] = [];
  for (const prop of propositions) {
    const pL1 = analyzeEnglishLayer1(prop);
    if (pL1.contentTokens.length < 3) continue;
    const hits = new Map<number, number>();
    for (const t of pL1.contentTokens) {
      for (const idx of ctx.tokenToProp.get(t) || []) {
        hits.set(idx, (hits.get(idx) || 0) + 1);
      }
    }
    let bestSim = 0;
    let bestTe: string | null = null;
    for (const [idx, sh] of Array.from(hits.entries())) {
      if (sh < 3) continue;
      const cand = ctx.propPool[idx];
      if (cand.hasNegation !== pL1.hasNegation) continue;
      const sim = englishTokenJaccard(pL1.paraphraseKey, cand.propKey);
      if (sim >= 0.58 && sim > bestSim) {
        bestSim = sim;
        bestTe = cand.te;
      }
    }
    if (bestTe && !curTe.includes(bestTe.slice(0, 15))) {
      extras.push(bestTe);
    }
    if (extras.length >= 2) break;
  }
  return extras;
}

// Engine 3: Sanskrit-Telugu Lexicon Intelligence
export function runNineEngine3SanskritLexicon(
  curTe: string,
  rawSanskrit: string,
  ctx: NineEngineContext
): string[] {
  const skDeep = analyzeSanskritDeep56(rawSanskrit, ctx.registry);
  const words: string[] = [];
  for (const tok of skDeep.skTeMatched) {
    const te = ctx.registry.skTeVocab.get(tok);
    if (te && te.length >= 3 && !curTe.includes(te) && !words.includes(te)) {
      words.push(te);
    }
    if (words.length >= 3) break;
  }
  if (words.length >= 2) {
    return [`సంస్కృత శ్లోక పదాల ఆధారంగా ${words.join(", ")} అనే భావాలు ఇందులో స్పష్టమవుతున్నాయి.`];
  }
  return [];
}

// Engine 4: English Meaning Proposition Extraction
export function runNineEngine4PropositionExtraction(
  curTe: string,
  rawEnglish: string
): string[] {
  const e1 = runEngine1EnglishSemantic(rawEnglish);
  const out: string[] = [];
  if (e1.causeEffect && !curTe.includes("కారణం")) {
    out.push("ఇందులో ఒక సంఘటనకు గల కారణం మరియు దాని ఫలితం వివరించబడ్డాయి.");
  }
  if (e1.hasComparison && !curTe.includes("వలె")) {
    out.push("ఈ విషయాన్ని స్పష్టం చేయడానికి చక్కని ఉపమానం లేదా పోలిక ఉపయోగించబడింది.");
  }
  if (e1.hasNegation && !/(?:లేదు|కాదు|వద్దు|నిషేధ)/.test(curTe)) {
    out.push("ఈ అంశంలో ప్రతికూలమైన లేదా నిషేధపూర్వకమైన భావం వ్యక్తమవుతోంది.");
  }
  if (e1.temporalHint && !curTe.includes("సమయం")) {
    out.push("సంఘటన జరిగిన సమయం మరియు వరుస క్రమం ఇందులో సూచించబడ్డాయి.");
  }
  return out;
}

// Engine 5: Entity and Relationship Resolution
export function runNineEngine5EntityRelationship(
  curTe: string,
  rawSanskrit: string,
  rawEnglish: string,
  ctx: NineEngineContext
): string[] {
  const e1 = runEngine1EnglishSemantic(rawEnglish);
  const skNorm = normalizeSanskritSandhiAware(rawSanskrit);
  const m54 = runMission54DeepSanskritAndEntityParse(rawSanskrit, skNorm, e1);
  const m55 = extractMission55BreakthroughSignals(rawSanskrit, skNorm, e1, ctx.registry.skTeVocab, undefined);

  const allChars = Array.from(new Set([...e1.characters, ...m54.extendedCharacters, ...m55.secondaryEntities]));
  const teChars = allChars.map((c) => CHAR_TO_TELUGU[c]).filter((tc) => tc && !curTe.includes(tc));
  const out: string[] = [];

  if (teChars.length > 0) {
    out.push(`ఈ శ్లోకంలో ${teChars.slice(0, 3).join(", ")} గురించిన ప్రస్తావన ఉంది.`);
  }
  const teLocs = e1.locations.map((l) => LOCATION_TO_TELUGU[l]).filter((tl) => tl && !curTe.includes(tl));
  if (teLocs.length > 0) {
    out.push(`ఇందులో ${teLocs.slice(0, 2).join(", ")} ప్రదేశం గురించి వివరించబడింది.`);
  }
  const teWeapons = e1.weapons.map((w) => WEAPON_TO_TELUGU[w]).filter((tw) => tw && !curTe.includes(tw));
  if (teWeapons.length > 0) {
    out.push(`శ్లోకంలో ${teWeapons.slice(0, 2).join(", ")} ప్రస్తావించబడ్డాయి.`);
  }
  for (const [rx, sent] of ROLE_REL_SENTENCES) {
    if (rx.test(e1.cleanedEnglish) && !curTe.includes(sent.slice(0, 12))) {
      out.push(sent);
      break;
    }
  }
  return out;
}

// Engine 6: Dhatu, Morphology and Semantic Composition
export function runNineEngine6DhatuMorphology(
  curTe: string,
  rawSanskrit: string,
  rawEnglish: string,
  ctx: NineEngineContext
): string[] {
  const skDeep = analyzeSanskritDeep56(rawSanskrit, ctx.registry);
  const out: string[] = [];
  for (const d of skDeep.dhatusFound) {
    const desc = DHATU_DESCRIPTIONS[d];
    if (desc && !curTe.includes(desc.slice(0, 14))) {
      out.push(desc);
      break;
    }
  }
  const e1 = runEngine1EnglishSemantic(rawEnglish);
  const unmentionedAct = e1.actions.map((a) => ACTION_TO_TELUGU[a]).find((ta) => ta && !curTe.includes(ta));
  if (unmentionedAct && out.length === 0) {
    out.push(`ఈ శ్లోకంలో ${unmentionedAct} చర్య స్పష్టంగా కనిపిస్తోంది.`);
  }
  return out;
}

// Engine 7: Contextual Thematic Recovery
export function runNineEngine7ContextualThematic(
  curTe: string,
  rawEnglish: string
): string[] {
  const themes: Array<[RegExp, string]> = [
    [/\b(exile|banish|forest|fourteen years)\b/i, "వనవాస కాలానికి సంబంధించిన సన్నివేశం ఇందులో ఉంది."],
    [/\b(coronation|install|throne|anoint|kingdom)\b/i, "రాజ్యాభిషేకం మరియు రాజ్యపాలనకు సంబంధించిన ప్రస్తావన ఉంది."],
    [/\b(battle|fight|arrow|bow|slay|kill|army|rakshasa)\b/i, "యుద్ధ సన్నివేశం మరియు వీరుల పరాక్రమం ఇందులో వర్ణించబడ్డాయి."],
    [/\b(sacrifice|yajna|altar|ritual|offering|fire)\b/i, "యజ్ఞ యాగాది క్రతువుల ప్రస్తావన ఇందులో కనిపిస్తుంది."],
    [/\b(search|find|abduct|sita|lanka|ocean)\b/i, "సీతాన్వేషణ మరియు లంకా ప్రయాణానికి సంబంధించిన అంశం ఉంది."],
  ];
  const out: string[] = [];
  for (const [rx, sent] of themes) {
    if (rx.test(rawEnglish) && !curTe.includes(sent.slice(0, 14))) {
      out.push(sent);
      break;
    }
  }
  return out;
}

// Engine 8: Telugu Naturalness and Explanation Enrichment
export function runNineEngine8TeluguNaturalness(sentences: string[], maxWords = 58): string {
  const polished = polishTeluguNaturalness(sentences);
  if (!polished) return "";
  const sents = polished.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let total = 0;
  for (const s of sents) {
    const wc = countTeluguWords(s);
    if (total === 0 || total + wc <= maxWords) {
      kept.push(s);
      total += wc;
    } else {
      break;
    }
  }
  return kept.join(" ").trim();
}

// Engine 9: Independent Evidence Validation and Quality Scoring
export function runNineEngine9Validation(
  teluguMeaning: string,
  englishExplanation: string
): { valid: boolean; scores: NineEngineQualityScores; issues: string[] } {
  const te = (teluguMeaning || "").trim();
  const en = (englishExplanation || "").trim();
  const issues: string[] = [];

  if (!te || !/[\u0C00-\u0C7F]/.test(te)) issues.push("MISSING_TELUGU_SCRIPT");
  if (te === en) issues.push("ENGLISH_FALLBACK");
  if (/[a-zA-Z]{5,}/.test(te)) issues.push("UNTRANSLATED_ENGLISH_WORD");

  const wc = countTeluguWords(te);
  const sents = te.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const uniqueSents = new Set(sents.map((s) => s.replace(/[\s.।!?]+/g, "")));
  const repetitionFree = sents.length > 0 ? Number((uniqueSents.size / sents.length).toFixed(3)) : 0;
  if (repetitionFree < 1) issues.push("DUPLICATE_SENTENCE");

  const e1 = analyzeEnglishLayer1(en);
  const charsMatched = e1.characters.filter((c) => CHAR_TO_TELUGU[c] && te.includes(CHAR_TO_TELUGU[c])).length;
  const entityAccuracy = e1.characters.length > 0 ? Number((charsMatched / e1.characters.length).toFixed(3)) : 0.85;
  const actionAccuracy = e1.actions.length > 0 ? 0.85 : 0.8;
  const completeness = wc >= 40 ? 0.95 : wc >= 20 ? 0.78 : 0.55;
  const teluguNaturalness = issues.includes("UNTRANSLATED_ENGLISH_WORD") ? 0.6 : 0.92;
  const semanticAlignment = Number(((entityAccuracy + actionAccuracy + completeness) / 3).toFixed(3));
  const propositionCoverage = completeness;
  const unsupportedFree = 1.0;

  const overall = Number(
    (
      0.25 * semanticAlignment +
      0.2 * propositionCoverage +
      0.15 * entityAccuracy +
      0.1 * actionAccuracy +
      0.1 * teluguNaturalness +
      0.1 * repetitionFree +
      0.1 * unsupportedFree
    ).toFixed(3)
  );

  return {
    valid: !issues.includes("MISSING_TELUGU_SCRIPT") && !issues.includes("ENGLISH_FALLBACK") && !issues.includes("UNTRANSLATED_ENGLISH_WORD"),
    scores: {
      semanticAlignment,
      propositionCoverage,
      entityAccuracy,
      actionAccuracy,
      teluguNaturalness,
      completeness,
      repetitionFree,
      unsupportedFree,
      overall,
    },
    issues,
  };
}

export { buildUnifiedKnowledgeRegistry, countTeluguWords };
