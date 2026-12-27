import {
  analyzeEnglishLayer1,
  buildGroundedPartialExplanation,
  buildUnifiedKnowledgeRegistry,
  runEngine6TeluguComposition,
  type UnifiedKnowledgeRegistry,
} from "./mission57-partial-engine";
import { analyzeSanskritDeep56 } from "./mission56-universal-engine";

const KANDA_TO_TELUGU: Record<number, string> = {
  1: "బాలకాండ",
  2: "అయోధ్యకాండ",
  3: "అరణ్యకాండ",
  4: "కిష్కింధాకాండ",
  5: "సుందరకాండ",
  6: "యుద్ధకాండ",
  7: "ఉత్తరకాండ",
};

const CONCEPT_PATTERNS: Array<[RegExp, string]> = [
  [/\b(king|monarch|monarchs)\b/i, "రాజు"],
  [/\b(rishi|sage|ascetic|worshipful)\b/i, "మహర్షి లేదా పూజనీయుడు"],
  [/\b(son|child|progeny|dear son)\b/i, "పుత్రుడు లేదా సంతానము"],
  [/\b(daughter|maiden)\b/i, "పుత్రిక లేదా కన్య"],
  [/\b(wife|wives|cowife)\b/i, "భార్య"],
  [/\b(marriage|suitor|union)\b/i, "వివాహము లేదా దాంపత్య విషయము"],
  [/\b(wealth|gems|treasury|gifts)\b/i, "సంపద మరియు రత్నాలు"],
  [/\b(altar|sacrifice|worship)\b/i, "యజ్ఞవేదిక లేదా పూజ"],
  [/\b(birds|deer|elephants|lions|tigers|bears|buffaloes|carnivores)\b/i, "పక్షులు లేదా వన్యప్రాణులు"],
  [/\b(night|dawn|stars)\b/i, "రాత్రి మరియు నక్షత్రాల వర్ణన"],
  [/\b(grieve|distressed|frightened|harm|dreadful)\b/i, "భయము లేదా ఆందోళన నివారణ"],
  [/\b(pray|folded hands|kind to me)\b/i, "వినయపూర్వకమైన ప్రార్థన"],
  [/\b(love|affection|wellmanaged|work|carry out)\b/i, "శ్రద్ధ మరియు ప్రేమతో కార్యనిర్వహణ"],
  [/\b(peace|auspicious|prosperity)\b/i, "శాంతి మరియు శుభము"],
  [/\b(adversary|defeated|enemy)\b/i, "శత్రువు లేదా ప్రతిపక్షము"],
  [/\b(world|people|anybody|person)\b/i, "లోకము మరియు ప్రజలు"],
  [/\b(words|speak|appealed|awaiting|proceed|delay|go)\b/i, "సంభాషణ మరియు కదలిక"],
  [/\b(water|river|stream|food|fruit|forest|tree|mountain|earth)\b/i, "ప్రకృతి మరియు పరిసరాల ప్రస్తావన"],
];

export interface Mission58PartialResult {
  coordinate: string;
  teluguMeaning: string | null;
  classification: "PARTIAL" | "PENDING";
  method: string;
  evidenceItems: string[];
  confidence: number;
}

export function recoverFinal62Record(
  item: { coordinate: string; kanda: number; kandaName: string; sarga: number; shloka: number; uploadedSanskrit: string; englishExplanation: string },
  registry: UnifiedKnowledgeRegistry
): Mission58PartialResult {
  const en = (item.englishExplanation || "").trim();
  const sk = (item.uploadedSanskrit || "").trim();

  // 1. Special handling for colophons
  if (/end of the .*? sarga/i.test(en) || /इत्यार्षे|श्रीमद्रामायणे/.test(sk)) {
    const kTe = KANDA_TO_TELUGU[item.kanda] || item.kandaName;
    const te = `ఇది శ్రీమద్వాల్మీకి రామాయణంలోని ${kTe}, ${item.sarga}వ సర్గ యొక్క సమాప్తిని తెలిపే ముగింపు శ్లోకము.`;
    return {
      coordinate: item.coordinate,
      teluguMeaning: te,
      classification: "PARTIAL",
      method: "colophon_section_interpretation",
      evidenceItems: [`Kanda:${item.kanda}`, `Sarga:${item.sarga}`],
      confidence: 0.85,
    };
  }

  // 2. Try Mission 57 grounded partial first
  const m57 = buildGroundedPartialExplanation(item, registry, undefined);
  if (m57.matchCategory === "PARTIAL" && m57.teluguMeaning) {
    return {
      coordinate: item.coordinate,
      teluguMeaning: m57.teluguMeaning,
      classification: "PARTIAL",
      method: "mission57_grounded_partial",
      evidenceItems: [...m57.evidenceChars, ...m57.evidenceActions],
      confidence: m57.confidence,
    };
  }

  // 3. Concept, Dialogue & Sanskrit-Telugu Lexicon Partial Reconstruction
  const concepts: string[] = [];
  const evidenceItems: string[] = [];
  for (const [rx, teConcept] of CONCEPT_PATTERNS) {
    if (rx.test(en) && !concepts.includes(teConcept)) {
      concepts.push(teConcept);
      evidenceItems.push(teConcept);
    }
  }

  const skDeep = analyzeSanskritDeep56(sk, registry);
  const skWordsTe: string[] = [];
  for (const tok of skDeep.skTeMatched.slice(0, 4)) {
    const teW = registry.skTeVocab.get(tok);
    if (teW && !skWordsTe.includes(teW)) {
      skWordsTe.push(teW);
      evidenceItems.push(`sk:${tok}`);
    }
  }

  const isDialogue = /["'“”‘’]|^\s*O\s+[A-Z]/i.test(en) || /\b(i|you|my|your|me)\b/i.test(en);
  const hasNegation = analyzeEnglishLayer1(en).hasNegation || skDeep.hasNegation;

  const sentences: string[] = [];
  if (concepts.length > 0) {
    const topConcepts = concepts.slice(0, 3).join(", ");
    const dialPrefix = isDialogue ? "ప్రత్యక్ష సంభాషణ రూపంలో ఉన్న ఈ శ్లోకంలో" : "ఈ శ్లోకంలో";
    const negSuffix = hasNegation ? " (ప్రతికూల లేదా నిషేధ భావంతో)" : "";
    sentences.push(`${dialPrefix} ${topConcepts} గురించిన ప్రస్తావన${negSuffix} కనిపిస్తోంది.`);
  } else if (skWordsTe.length > 0) {
    sentences.push(`ఈ శ్లోకంలోని సంస్కృత పదాల ఆధారంగా ${skWordsTe.join(", ")} అనే అంశాలు సూచించబడుతున్నాయి.`);
  }

  if (sentences.length === 0) {
    return {
      coordinate: item.coordinate,
      teluguMeaning: null,
      classification: "PENDING",
      method: "insufficient_evidence",
      evidenceItems: [],
      confidence: 0,
    };
  }

  const polished = runEngine6TeluguComposition(sentences.join(" "), en, "PARTIAL", false);

  return {
    coordinate: item.coordinate,
    teluguMeaning: polished.polishedTelugu || sentences.join(" "),
    classification: "PARTIAL",
    method: "concept_dialogue_lexicon_partial",
    evidenceItems,
    confidence: Number(Math.min(0.75, 0.4 + evidenceItems.length * 0.08).toFixed(3)),
  };
}

export { buildUnifiedKnowledgeRegistry };
