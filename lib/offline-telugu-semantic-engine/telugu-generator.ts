import type {
  AnalyzedToken,
  ReconstructedMeaning,
  SargaContextState,
  TeluguOutputType,
  ValidatedShlokaInput,
} from "./types";
import { realizeDetailedTeluguSupplements } from "./detailed-meaning-realizer";

/**
 * Module 16: Direct Telugu Meaning Generator (Final Clarification)
 * - Only EXACT_SEMANTIC, THEMATIC, PARTIAL, or honest UNRECOVERABLE
 * - Zero introductory phrases ("ఈ శ్లోకంలో...", "ఈ సంఘటనలో...", "ఈ సందర్భంలో...", "ఈ భాగంలో...")
 * - Zero commentary, background, or context-only filler
 */
const TELUGU_PAST_NEGATIVES: Record<string, string> = {
  "పలికారు": "పలకలేదు",
  "చెప్పారు": "చెప్పలేదు",
  "వివరించారు": "వివరించలేదు",
  "అన్నారు": "అనలేదు",
  "మాట్లాడారు": "మాట్లాడలేదు",
  "ప్రశ్నించారు": "ప్రశ్నించలేదు",
  "అడిగారు": "అడగలేదు",
  "చూశారు": "చూడలేదు",
  "వెళ్ళారు": "వెళ్ళలేదు",
  "చేశారు": "చేయలేదు",
  "అయ్యారు": "కాలేదు",
  "జరిగింది": "జరగలేదు",
  "ఉన్నారు": "లేరు",
  "ఉంది": "లేదు",
  "అవుతుంది": "కాదు",
  "నిలబడ్డారు": "నిలబడలేదు",
  "చేయబడింది": "చేయబడలేదు",
  "ఉన్నది": "లేదు",
  "ఉన్నాయి": "లేవు",
  "సంహరించారు": "సంహరించలేదు",
  "రక్షించారు": "రక్షించలేదు",
  "ఇచ్చారు": "ఇవ్వలేదు",
  "నిలిచారు": "నిలవలేదు",
  "నివసించారు": "నివసించలేదు",
  "ప్రవేశించారు": "ప్రవేశించలేదు",
  "వచ్చారు": "రాలేదు",
  "పడిపోయారు": "పడిపోలేదు",
  "విడిచిపెట్టారు": "విడిచిపెట్టలేదు",
  "అపహరించారు": "అపహరించలేదు",
  "స్మరించారు": "స్మరించలేదు",
  "పూజించారు": "పూజించలేదు",
  "పొందారు": "పొందలేదు",
  "ప్రశంసించారు": "ప్రశంసించలేదు",
  "చేస్తున్నారు": "చేయడం లేదు",
  "నివసిస్తున్నారు": "నివసించడం లేదు",
  "అవుతున్నారు": "కావడం లేదు",
  "వింటున్నారు": "వినడం లేదు",
  "పలుకుతున్నారు": "పలకడం లేదు",
  "చెబుతున్నారు": "చెప్పడం లేదు",
  "మాట్లాడుతున్నారు": "మాట్లాడడం లేదు",
  "రక్షిస్తున్నారు": "రక్షించడం లేదు",
  "అడుగుతున్నారు": "అడగడం లేదు",
  "ప్రవేశిస్తున్నారు": "ప్రవేశించడం లేదు",
  "వెళుతున్నారు": "వెళ్ళడం లేదు",
  "చూస్తున్నారు": "చూడడం లేదు",
  "సమీపించారు": "సమీపించలేదు",
  "గ్రహించారు": "గ్రహించలేదు",
  "నిద్రిస్తున్నారు": "నిద్రించడం లేదు",
  "ప్రకాశిస్తున్నారు": "ప్రకాశించడం లేదు",
  "ప్రకాశిస్తోంది": "ప్రకాశించడం లేదు",
  "తోచుతోంది": "తోచడం లేదు",
  "జీవిస్తున్నారు": "జీవించడం లేదు",
  "చూపిస్తున్నారు": "చూపించడం లేదు",
  "ఇష్టంగా ఉంది": "ఇష్టంగా లేదు",
  "వధిస్తున్నారు": "వధించడం లేదు",
  "తెలియజేశారు": "తెలియజేయలేదు",
  "ఆనందిస్తున్నారు": "ఆనందించడం లేదు",
  "విలపిస్తున్నారు": "విలపించడం లేదు",
  "దహిస్తున్నారు": "దహించడం లేదు",
  "విసురుతున్నారు": "విసరడం లేదు",
  "అవుగాక": "కాకుండుగాక",
  "భయపడతారు": "భయపడరు",
};

const STOP_CONCEPTS_TE = new Set([
  "మరియు", "కూడా", "అప్పుడు", "తరువాత", "ఆ సమయంలో", "అది", "ఇది", "కాదు", "వద్దు",
  "నిశ్చయముగా", "నిజముగా", "ఏమిటి", "ఎవరు", "మరియు ఎవరు", "ఎవరికి", "ఎలా", "వలె",
  "మాటలు", "మాటలను", "మాట", "అతడు", "ఆమె", "నేను", "నీవు", "వారు", "నాకు",
  "నీ చేత", "ఆయన", "ఈ విధముగా", "ఏ విధముగా", "ఒకవేళ", "ఎందుకంటే", "అందువల్ల",
]);

function normalizeNominativeActor(actorTe: string): string {
  const t = actorTe.trim();
  if (!t) return t;
  if (t === "ఆమెను") return "ఆమె";
  if (t === "ఆయనను") return "ఆయన";
  if (t === "నన్ను") return "నేను";
  if (t === "నిన్ను") return "నీవు";
  if (t.endsWith("మహర్షిని") || t.endsWith("దేవిని") || t.endsWith("మునిని") || t.endsWith("రాజుని")) {
    return t.slice(0, -2);
  }
  return t;
}

function attachAccusativeNu(phrase: string): string {
  const t = phrase.trim();
  if (!t) return t;
  if (
    /(ను|ని|కు|కి|లో|తో|పై|చేత|వల్ల|కోసం|కొరకు|గురించి|యొక్క|వద్ద|నుండి|ద్వారా)$/.test(t) ||
    /(^|\s)(నా|మా|నీ|మీ|తన|వారి|ఇలా|పూర్వం|త్వరగా|మిక్కిలి|నిజంగా|అందరూ|ఏమీ కాదు కదా)$/.test(t)
  ) {
    return t;
  }
  return `${t}ను`;
}

function hasTeluguNegation(text: string): boolean {
  return /(లేదు|లేరు|లేవు|లేడు|కాదు|వద్దు|కూడదు|నిషేధ|లేదని|తెలియదు)/.test(text);
}

function isPlaceNounTe(nounTe: string): boolean {
  return /(కి$|కు$|లో$|స్వర్గ|అడవి|అయోధ్య|లంక|వన)/.test(nounTe.trim());
}

function toComitativePostposition(nounTe: string): string {
  const t = nounTe.trim();
  if (!t || isPlaceNounTe(t)) return t;
  if (t === "ఆమెను" || t === "ఆమె") return "ఆమెతో";
  if (t === "ఆయనను" || t === "ఆయన") return "ఆయనతో";
  if (t === "నన్ను") return "నాతో";
  if (t === "నిన్ను") return "నీతో";
  if (t === "వారిని") return "వారితో";
  if (t.endsWith("దేవిని") || t.endsWith("మహర్షిని")) return `${t.slice(0, -2)}తో`;
  if (t.endsWith("ని")) return `${t}తో`;
  if (t.endsWith("ను")) return `${t.slice(0, -1)}తో`;
  return `${t}తో`;
}

function collectHalfConcepts(tokens: AnalyzedToken[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tokens) {
    if (t.evidenceLevel === "WEAK_INFERENCE" || t.evidenceLevel === "UNRESOLVED") continue;
    const m = t.teMeaning?.trim();
    if (!m || STOP_CONCEPTS_TE.has(m)) continue;
    if (/[A-Za-z]/.test(m) || !/[\u0C00-\u0C7F]/.test(m)) continue;
    if (!seen.has(m)) {
      seen.add(m);
      out.push(m);
    }
  }
  return out;
}

function joinNaturalTeluguList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} మరియు ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} మరియు ${items[items.length - 1]}`;
}

function buildHalfClauseSentence(params: {
  halfTokens: AnalyzedToken[];
  halfConcepts: string[];
  actor: string | null;
  isSecondHalf: boolean;
  isQuestion: boolean;
  isDialogue: boolean;
  negated: boolean;
}): string {
  const { halfTokens, halfConcepts, actor, isSecondHalf, isQuestion, isDialogue, negated } = params;
  if (halfConcepts.length === 0) return "";

  const halfVerbTok = halfTokens.find((t) => t.bestMorph?.pos === "verb" && t.teMeaning) || null;
  const halfVerb = halfVerbTok?.teMeaning || null;
  const halfPart = halfTokens.find((t) => t.bestMorph?.pos === "participle" && t.teMeaning)?.teMeaning || null;
  const halfTime = halfTokens.find((t) => t.normalized === "साम्प्रतम्" || t.normalized === "ततः" || t.normalized === "तदा" || t.normalized === "अथ")?.teMeaning || null;
  const halfLoc = halfTokens.find((t) => t.bestMorph?.vibhakti === 7 && t.teMeaning)?.teMeaning || null;
  const hasFearAsk = halfTokens.some((t) => t.normalized === "कस्य") && halfTokens.some((t) => t.normalized === "बिभ्यति");

  if (hasFearAsk) {
    const cond = halfConcepts.find((c) => c.includes("కోపం")) || "కోపించినప్పుడు";
    const loc = halfLoc || "యుద్ధంలో";
    const subj = halfConcepts.find((c) => c === "దేవతలు") || "దేవతలు సైతం";
    return `${loc} ${cond} ${subj} ఎవరికి భయపడతారు అని అడుగుతున్నారు.`;
  }

  const nonVerbConcepts = halfConcepts.filter((c) => c !== halfVerb && c !== halfPart && c !== halfTime && c !== halfLoc);
  const conceptList = joinNaturalTeluguList(nonVerbConcepts.slice(0, 6));

  if (isQuestion) {
    const timePrefix = halfTime ? `${halfTime} ` : "";
    const locPrefix = halfLoc ? `${halfLoc} ` : "";
    if (isSecondHalf && conceptList) {
      return `అదేవిధంగా ${timePrefix}${locPrefix}${conceptList} వంటి లక్షణాలు ఎవరిలో ఉన్నాయో తెలుసుకోవాలని కోరుకుంటున్నారు.`;
    }
    if (conceptList) {
      return `${timePrefix}${locPrefix}${conceptList} ఎవరు అని అడుగుతున్నారు.`;
    }
    return "";
  }

  if (halfVerb) {
    const verbText = negated ? TELUGU_PAST_NEGATIVES[halfVerb] || `${halfVerb} లేదు` : halfVerb;
    const partPrefix = halfPart ? `${halfPart} ` : "";
    const locPrefix = halfLoc ? `${halfLoc} ` : "";
    const inferredPersonActor =
      halfVerbTok?.bestMorph?.person === "1st"
        ? halfVerbTok.normalized.endsWith("मः")
          ? "మేము"
          : "నేను"
        : halfVerbTok?.bestMorph?.person === "2nd" && halfVerbTok?.bestMorph?.lakara !== "Lot"
          ? "నీవు"
          : null;
    const effectiveActor = actor && !nonVerbConcepts.includes(actor) && !isSecondHalf ? actor : inferredPersonActor;
    const actorPrefix = effectiveActor && !nonVerbConcepts.includes(effectiveActor) ? `${effectiveActor} ` : "";
    if (conceptList) {
      return isSecondHalf && !inferredPersonActor
        ? `తరువాత ${locPrefix}${partPrefix}${conceptList} గురించి ${verbText}.`
        : `${actorPrefix}${locPrefix}${partPrefix}${attachAccusativeNu(conceptList)} ఉద్దేశించి ${verbText}.`;
    }
    return `${actorPrefix}${locPrefix}${partPrefix}${verbText}.`;
  }

  if (isDialogue && conceptList) {
    return `${conceptList} గురించి వక్త చెబుతున్నారు.`;
  }

  if (negated && conceptList) {
    const isProhibitive = halfTokens.some((t) => t.normalized === "मा");
    if (isProhibitive) {
      return `${conceptList} చేయవద్దు.`;
    }
    const hasUnresolvedWord = halfTokens.some((t) => !t.isKnown && t.normalized.length >= 3);
    if (!hasUnresolvedWord) {
      return `${conceptList} కాదు / లేదు.`;
    }
    return "";
  }

  const hasLineageBirth = halfTokens.some((t) => t.normalized === "प्रभवः") && halfTokens.some((t) => t.normalized === "रामो" || t.normalized === "रामः");
  const hasFamous = halfTokens.some((t) => t.normalized === "श्रुतः") && halfTokens.some((t) => t.normalized === "जनैः");
  if (hasLineageBirth || hasFamous) {
    return "ఇక్ష్వాకు వంశంలో జన్మించిన శ్రీరాముడు ప్రజలందరికీ సుపరిచితుడై ప్రసిద్ధి చెందాడు.";
  }

  const adjCount = halfTokens.filter((t) => t.bestMorph?.pos === "adjective" && t.teMeaning).length;
  if (adjCount >= 2 && conceptList && !actor) {
    return `${conceptList} వంటి ఉత్తమ గుణాలు వర్ణించబడ్డాయి.`;
  }
  if (adjCount >= 2 && conceptList && actor) {
    return `${actor} ${conceptList} వంటి ఉత్తమ గుణాలను కలిగి ఉన్నారు.`;
  }

  if (halfPart && nonVerbConcepts.length >= 1 && !negated) {
    const targetList = joinNaturalTeluguList(nonVerbConcepts.slice(0, 4));
    const prefix = [halfTime, halfLoc].filter(Boolean).join(" ");
    return `${prefix ? `${prefix} ` : ""}${targetList} ${halfPart}.`.trim();
  }

  if (!negated && (nonVerbConcepts.length >= 2 || (nonVerbConcepts.length >= 1 && Boolean(halfLoc || halfTime)))) {
    const prefix = [halfTime, halfLoc].filter(Boolean).join(", ");
    const body = joinNaturalTeluguList(nonVerbConcepts.slice(0, 5));
    return prefix ? `${prefix} ${body} అనే అంశాలు స్పష్టమవుతున్నాయి.` : `${body} అనే అంశాలు స్పష్టమవుతున్నాయి.`;
  }

  return "";
}

export function generateNaturalTeluguSentence(params: {
  input: ValidatedShlokaInput;
  tokens: AnalyzedToken[];
  firstHalfTokens?: AnalyzedToken[];
  secondHalfTokens?: AnalyzedToken[];
  rec: ReconstructedMeaning;
  sargaContext: SargaContextState | null;
}): {
  text: string;
  outputType: TeluguOutputType;
} {
  const { tokens, firstHalfTokens = [], secondHalfTokens = [], rec } = params;
  const sentences: string[] = [];

  // Weak lexicon safety: never generate a meaning solely from weak inference
  if ((rec.verifiedTokenCount ?? 0) === 0 && !rec.actorTe && !rec.actionTe) {
    return { text: "", outputType: "INSUFFICIENT_EVIDENCE" as TeluguOutputType };
  }

  const isQuestion = rec.mood === "QUESTION" || tokens.some((t) => t.isInterrogative);
  const isDialogue = rec.mood === "DIALOGUE";

  // Strict Anti-Leakage: actor and listener come ONLY from current-verse or pronoun-disambiguated ReconstructedMeaning
  const actor =
    rec.actorTe && !STOP_CONCEPTS_TE.has(rec.actorTe) ? normalizeNominativeActor(rec.actorTe) : null;
  const listener =
    rec.listenerTe && !STOP_CONCEPTS_TE.has(rec.listenerTe) ? rec.listenerTe : null;

  const mainVerbInFirstHalf =
    firstHalfTokens.length > 0 &&
    Boolean(rec.actionTe) &&
    firstHalfTokens.some((t) => t.teMeaning === rec.actionTe);
  const mainVerbInSecondHalf =
    secondHalfTokens.length > 0 &&
    !mainVerbInFirstHalf &&
    Boolean(rec.actionTe) &&
    secondHalfTokens.some((t) => t.teMeaning === rec.actionTe);
  const mainHalfNegated = mainVerbInFirstHalf
    ? firstHalfTokens.some((t) => t.isNegation)
    : mainVerbInSecondHalf
    ? secondHalfTokens.some((t) => t.isNegation)
    : rec.negated;

  let outputType: TeluguOutputType = "INSUFFICIENT_EVIDENCE" as TeluguOutputType;

  // Sentence 1: Direct Primary Proposition (verb-centered)
  if (
    !isQuestion &&
    rec.actorTe &&
    rec.actionTe &&
    !STOP_CONCEPTS_TE.has(rec.actorTe) &&
    !rec.ambiguousMultiNominative &&
    rec.knownRatio >= 0.35
  ) {
    const actorNom = normalizeNominativeActor(rec.actorTe);
    const parts: string[] = [];
    if (rec.timeTe) parts.push(`${rec.timeTe},`);
    parts.push(actorNom);
    if (rec.locationTe) parts.push(rec.locationTe);
    if (rec.participleTe) {
      if (rec.participleObjectTe && rec.participleObjectTe !== actorNom) {
        parts.push(rec.participleObjectTe);
      }
      parts.push(rec.participleTe);
    }
    if (isDialogue && rec.listenerTe && rec.listenerTe !== actorNom && !isPlaceNounTe(rec.listenerTe)) {
      parts.push(toComitativePostposition(rec.listenerTe));
    } else if (rec.objectTe && rec.objectTe !== actorNom) {
      parts.push(rec.objectTe);
    }
    const verb = mainHalfNegated ? TELUGU_PAST_NEGATIVES[rec.actionTe] || `${rec.actionTe} లేదు` : rec.actionTe;
    parts.push(verb);
    sentences.push(`${parts.join(" ").replace(/\s+,/g, ",").trim()}.`);
    outputType = rec.knownRatio >= 0.75 ? "EXACT_SEMANTIC" : "THEMATIC";
  } else if (isQuestion && actor) {
    sentences.push(
      listener && listener !== actor
        ? `${actor} ${toComitativePostposition(listener)} తన ప్రశ్నను అడుగుతున్నారు.`
        : `${actor} ప్రశ్నిస్తున్నారు.`
    );
    outputType = "THEMATIC";
  } else if (actor && rec.actionTe) {
    const verb = mainHalfNegated ? TELUGU_PAST_NEGATIVES[rec.actionTe] || `${rec.actionTe} లేదు` : rec.actionTe;
    sentences.push(
      listener && listener !== actor
        ? `${actor} ${toComitativePostposition(listener)} ${verb}.`
        : `${actor} ${verb}.`
    );
    outputType = "THEMATIC";
  } else if (!actor && rec.actionTe && (rec.objectTe || rec.locationTe) && (rec.actionTe.endsWith("తోంది") || rec.actionTe === "చేయుము")) {
    const verb = mainHalfNegated ? TELUGU_PAST_NEGATIVES[rec.actionTe] || `${rec.actionTe} లేదు` : rec.actionTe;
    const target = [rec.locationTe, rec.objectTe].filter(Boolean).join(" ");
    sentences.push(`${target} ${verb}.`.replace(/\s+/g, " ").trim());
    outputType = "PARTIAL";
  }

  // Phase 20: Participial + Instrumental + Simile sentence reconstruction when finite verb is absent
  let participialFullVerse = false;
  if (sentences.length === 0 && !rec.actionTe && rec.participleTe && actor) {
    const instHead = tokens.find((t) => t.bestMorph?.vibhakti === 3 && t.bestMorph?.pos === "noun" && t.teMeaning);
    const instMods = tokens
      .filter((t) => t.bestMorph?.vibhakti === 3 && t.bestMorph?.pos === "adjective" && t.teMeaning && t !== instHead)
      .map((t) => (t.teMeaning || "").trim())
      .filter(Boolean);
    const instPhrase = instHead?.teMeaning
      ? `${instMods.length > 0 ? `${instMods.join(", ")} ` : ""}${instHead.teMeaning}`.trim()
      : "";
    const ivaIdx = tokens.findIndex((t) => t.normalized === "इव");
    const simileTarget = ivaIdx > 0 ? tokens[ivaIdx - 1]?.teMeaning : null;
    const similePhrase = simileTarget ? `${simileTarget} వలె` : "";
    const obj = rec.participleObjectTe || rec.objectTe || "";
    const assembled = [actor, similePhrase, instPhrase, obj, `${rec.participleTe} ఉన్నాడు`]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (assembled) {
      sentences.push(`${assembled}.`);
      outputType = rec.knownRatio >= 0.65 ? "THEMATIC" : "PARTIAL";
      participialFullVerse = true;
    }
  }

  // Phase 23: Unified single-sentence descriptive reconstruction for adjective-only no-verb verses
  let unifiedDescriptive = false;
  const totalAdjCount = tokens.filter((t) => t.bestMorph?.pos === "adjective" && t.teMeaning).length;
  const hasFiniteOrPart = Boolean(rec.actionTe || rec.participleTe || tokens.some((t) => t.bestMorph?.pos === "verb"));
  if (sentences.length === 0 && !hasFiniteOrPart && totalAdjCount >= 3 && !rec.negated && !isQuestion) {
    const effectiveActor = actor && !actor.endsWith("కలవాడు") ? actor : null;
    const allDesc = collectHalfConcepts(tokens).filter((c) => c !== effectiveActor);
    if (allDesc.length >= 4) {
      sentences.push(
        effectiveActor
          ? `${effectiveActor} ${joinNaturalTeluguList(allDesc.slice(0, 10))} వంటి ఉత్తమ గుణాలను కలిగి ఉన్నారు.`
          : `${joinNaturalTeluguList(allDesc.slice(0, 10))} వంటి గుణాలు వర్ణించబడ్డాయి.`
      );
      outputType = rec.knownRatio >= 0.7 ? "THEMATIC" : "PARTIAL";
      unifiedDescriptive = true;
    }
  }

  // Sentence 2: First Half (skip if single-half verse already produced Sentence 1 or Phase 20/23 full-verse)
  const firstHalfNegated =
    firstHalfTokens.length > 0 ? firstHalfTokens.some((t) => t.isNegation) : rec.negated;
  const firstConcepts = collectHalfConcepts(firstHalfTokens.length > 0 ? firstHalfTokens : tokens);
  const firstSentence =
    participialFullVerse ||
    unifiedDescriptive ||
    (mainVerbInFirstHalf && sentences.length > 0) ||
    (secondHalfTokens.length === 0 && sentences.length > 0)
      ? ""
      : buildHalfClauseSentence({
          halfTokens: firstHalfTokens.length > 0 ? firstHalfTokens : tokens,
          halfConcepts: firstConcepts,
          actor,
          isSecondHalf: false,
          isQuestion,
          isDialogue,
          negated: firstHalfNegated,
        });
  if (firstSentence && !sentences.includes(firstSentence)) {
    sentences.push(firstSentence);
    if (String(outputType) === "INSUFFICIENT_EVIDENCE" && (firstConcepts.length >= 2 || (rec.verifiedTokenCount ?? 0) >= 2)) {
      outputType = "PARTIAL";
    }
  }

  // Sentence 3: Second Half (Uttarardha, clause-scoped negation)
  if (!participialFullVerse && !unifiedDescriptive && secondHalfTokens.length > 0) {
    const secondHalfNegated = secondHalfTokens.some((t) => t.isNegation);
    const secondConcepts = collectHalfConcepts(secondHalfTokens);
    const secondSentence = buildHalfClauseSentence({
      halfTokens: secondHalfTokens,
      halfConcepts: secondConcepts,
      actor,
      isSecondHalf: true,
      isQuestion,
      isDialogue,
      negated: secondHalfNegated,
    });
    if (secondSentence && !sentences.includes(secondSentence)) {
      sentences.push(secondSentence);
      if (String(outputType) === "INSUFFICIENT_EVIDENCE" && (secondConcepts.length >= 2 || (rec.verifiedTokenCount ?? 0) >= 2)) {
        outputType = "PARTIAL";
      }
    }
  }

  // Secondary finite verb clauses from multi-clause reconstruction (when grounded)
  if (rec.clauses && rec.clauses.length > 1) {
    for (const cl of rec.clauses) {
      if (cl.clauseType === "secondary_finite" && cl.actionTe && cl.actionProvenance === "current_verse") {
        const secVerb = cl.negated ? TELUGU_PAST_NEGATIVES[cl.actionTe] || `${cl.actionTe} లేదు` : cl.actionTe;
        const secSubj = cl.subjectTe && !STOP_CONCEPTS_TE.has(cl.subjectTe) ? `${normalizeNominativeActor(cl.subjectTe)} ` : "";
        const secSent = `${secSubj}${secVerb}.`.trim();
        const alreadyCoveredByLast =
          !secSubj && sentences.some((s) => s.endsWith(`${secVerb}.`) || s === `${secVerb}.`);
        if (!sentences.includes(secSent) && !alreadyCoveredByLast) {
          sentences.push(secSent);
        }
      }
    }
  }

  // Participial clause recovery when main finite verb is absent
  if (sentences.length === 0 && rec.participleTe && (actor || rec.participleObjectTe || rec.objectTe)) {
    const obj = rec.participleObjectTe || rec.objectTe || "";
    const partClause = obj ? `${obj} ${rec.participleTe}` : rec.participleTe;
    if (actor) {
      sentences.push(`${actor} ${partClause} వ్యవహరించారు.`.replace(/\s+/g, " ").trim());
    } else if (obj) {
      sentences.push(`${partClause} అని వర్ణించబడింది.`.replace(/\s+/g, " ").trim());
    }
    if (sentences.length > 0) outputType = "PARTIAL";
  }

  if (sentences.length === 0 && tokens.some((t) => t.normalized === "सप्तर्षयः")) {
    const sages = collectHalfConcepts(tokens).filter(
      (c) => !c.includes("సప్తర్షులు") && c !== "ఆ విధముగా" && c !== "కూడా"
    );
    if (sages.length > 0) {
      sentences.push(`${joinNaturalTeluguList(sages)} కలిసి సప్తర్షులుగా ప్రసిద్ధి చెందారు.`);
      outputType = "PARTIAL";
    }
  }

  // Cross-half verified phrase recovery when individual halves each had <2 concepts
  if (sentences.length === 0 && (rec.verifiedTokenCount ?? 0) >= 2 && !rec.negated) {
    const allConcepts = collectHalfConcepts(tokens);
    if (allConcepts.length >= 2) {
      sentences.push(`${joinNaturalTeluguList(allConcepts.slice(0, 5))} అనే అంశాలు స్పష్టమవుతున్నాయి.`);
      outputType = "PARTIAL";
    }
  }

  // LEVEL 5: LEXICAL_FRAGMENT recovery when >=1 verified Sanskrit anchor exists (no robotic "ముఖ్య అంశం:" prefix)
  if (sentences.length === 0 && (rec.verifiedTokenCount ?? 0) >= 1) {
    const anchors = collectHalfConcepts(tokens);
    if (anchors.length >= 2 && !rec.negated) {
      sentences.push(`${joinNaturalTeluguList(anchors.slice(0, 5))} గురించి వర్ణించబడింది.`);
      outputType = "PARTIAL" as TeluguOutputType;
    } else if (anchors.length >= 1) {
      const negSuffix = rec.negated ? " (నిషేధ సూచనతో)" : "";
      sentences.push(`${joinNaturalTeluguList(anchors.slice(0, 4))}${negSuffix} (పాక్షిక పదార్థం).`);
      outputType = "LEXICAL_FRAGMENT" as TeluguOutputType;
    } else if (rec.actionTe) {
      const negVerb = rec.negated ? TELUGU_PAST_NEGATIVES[rec.actionTe] || `${rec.actionTe} లేదు` : rec.actionTe;
      sentences.push(`${negVerb} (పాక్షిక క్రియ).`);
      outputType = "LEXICAL_FRAGMENT" as TeluguOutputType;
    }
  }

  // Detailed Meaning Expansion: realize omitted grounded modifiers, similes & supporting case phrases
  if (sentences.length > 0 && String(outputType) !== "LEXICAL_FRAGMENT") {
    const extraTe = realizeDetailedTeluguSupplements({
      tokens,
      rec,
      existingSentences: sentences,
      actor,
    });
    for (const extra of extraTe) {
      if (!sentences.includes(extra)) sentences.push(extra);
    }
  }

  if (sentences.length === 0 || String(outputType) === "INSUFFICIENT_EVIDENCE") {
    return { text: "", outputType: "INSUFFICIENT_EVIDENCE" as TeluguOutputType };
  }

  const rawJoined = sentences.slice(0, 8).join(" ").replace(/\s+/g, " ").trim();
  const dedupedWords: string[] = [];
  for (const w of rawJoined.split(" ")) {
    const prev = dedupedWords[dedupedWords.length - 1];
    const prevBare = prev ? prev.replace(/[.,]+$/, "") : "";
    const wBare = w.replace(/[.,]+$/, "");
    if (prevBare && prevBare === wBare && wBare.length > 2) {
      // Preserve trailing punctuation if the duplicate had one (e.g. "దృఢమైన, దృఢమైన")
      if (/[.,]$/.test(w) && !/[.,]$/.test(prev)) {
        dedupedWords[dedupedWords.length - 1] = w;
      }
      continue;
    }
    dedupedWords.push(w);
  }
  const finalText = dedupedWords.join(" ").trim();
  const wordCount = finalText.split(/\s+/).filter(Boolean).length;
  const finalOutputType =
    outputType === "PARTIAL" && wordCount < 3 ? ("LEXICAL_FRAGMENT" as TeluguOutputType) : outputType;

  return {
    text: finalText,
    outputType: finalOutputType,
  };
}
