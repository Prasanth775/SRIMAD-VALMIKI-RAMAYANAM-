import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";

export type RemovedSentenceCategory =
  | "GENUINELY_UNSUPPORTED"
  | "REPEATED"
  | "CORRECT_UNRECOGNIZED_BY_VALIDATOR"
  | "RELEVANT_STORY_CONTEXT"
  | "DIRECT_SHLOKA_MEANING"
  | "UNCERTAIN_REVIEW_REQUIRED";

export interface AuditedRemovedSentence {
  coordinate: string;
  sentence: string;
  category: RemovedSentenceCategory;
  restorable: boolean;
  evidence: string;
}

// Broader bilingual lexical pairs for catching valid Telugu sentences missed by strict Mission 66 validator
const EXTRA_BILINGUAL_PAIRS: Array<[RegExp, RegExp, string]> = [
  [/\b(?:question|asked|enquired|who)\b/i, /(?:ప్రశ్న|అడిగ|ఎవరు|తెలుసుకో)/, "question/inquiry"],
  [/\b(?:world|earth|people|men|assembly|citizens)\b/i, /(?:లోక|భూమి|జనుల|ప్రజల|సభ|పౌరు)/, "world/people"],
  [/\b(?:time|present|today|now|years|age)\b/i, /(?:కాలం|ప్రస్తుత|నేడు|సంవత్సర|వయస్సు)/, "time/period"],
  [/\b(?:mind|heart|soul|senses|intellect)\b/i, /(?:మనస్సు|హృదయ|ఆత్మ|ఇంద్రియ|బుద్ధి)/, "mind/heart"],
  [/\b(?:qualities|virtues|good|noble|great|best)\b/i, /(?:గుణ|సద్గుణ|మహా|శ్రేష్ఠ|ఉత్తమ)/, "qualities/virtues"],
  [/\b(?:victory|conquer|triumph|success)\b/i, /(?:విజయ|జయ|గెలుపు|సాఫల్య)/, "victory"],
  [/\b(?:river|water|ocean|mountain|forest|city|palace)\b/i, /(?:నది|నీరు|సముద్ర|పర్వత|అడవి|వనం|నగర|భవన)/, "place/nature"],
  [/\b(?:god|gods|devas|brahma|indra|shiva|vishnu)\b/i, /(?:దేవ|బ్రహ్మ|ఇంద్ర|శివ|విష్ణు|భగవ)/, "deities"],
  [/\b(?:king|prince|queen|minister|sage|brahmin)\b/i, /(?:రాజ|మహారాజ|రాణి|మంత్రి|మహర్షి|బ్రాహ్మణ)/, "roles"],
  [/\b(?:dharma|truth|duty|vow|righteous)\b/i, /(?:ధర్మ|సత్య|కర్తవ్య|వ్రత|సంకల్ప|నీతి)/, "dharma/truth"],
  [/\b(?:grief|sorrow|joy|happy|anger|fear)\b/i, /(?:దుఃఖ|శోక|ఆనంద|సంతోష|కోప|భయ)/, "emotion"],
];

const STORY_SENT_RX = /(?:కాండలోని|సర్గలో|కథాభాగంలో|కథా సన్నివేశం|వృత్తాంతం కొనసాగుతోంది|సంభాషణ)/;

export function auditRemovedSentences(
  record: ShlokaInputRecord,
  beforeTe: string,
  afterTe: string,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): AuditedRemovedSentence[] {
  const beforeSents = (beforeTe || "").split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const afterNorms = new Set(
    (afterTe || "")
      .split(/(?<=[.।!?])\s+/)
      .map((s) => s.replace(/[\s.।!?]+/g, ""))
      .filter(Boolean)
  );

  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const props = extractFullPropositions(record, graph, registry);
  const seenBefore = new Set<string>();
  const results: AuditedRemovedSentence[] = [];

  for (const sent of beforeSents) {
    const norm = sent.replace(/[\s.।!?]+/g, "");
    if (!norm) continue;
    if (seenBefore.has(norm)) {
      results.push({
        coordinate: record.coordinate,
        sentence: sent,
        category: "REPEATED",
        restorable: false,
        evidence: "Duplicate sentence in pre-Mission-66 text.",
      });
      continue;
    }
    seenBefore.add(norm);

    if (afterNorms.has(norm)) continue; // Was not removed

    // Check for explicit hallucinations first
    const ver = verifyThreeSourceMatch(sk, en, sent, registry, record.matchType);
    if (ver.hallucinatedCharacters.length > 0 || /ముహూర్తంలో|ఉపమానం లేదా పోలిక ఉపయోగించబడింది/.test(sent)) {
      results.push({
        coordinate: record.coordinate,
        sentence: sent,
        category: "GENUINELY_UNSUPPORTED",
        restorable: false,
        evidence: ver.reasons.join(", ") || "Unsupported character or boilerplate.",
      });
      continue;
    }

    if (ver.valid && ver.matchedConcepts.length >= 1) {
      results.push({
        coordinate: record.coordinate,
        sentence: sent,
        category: "DIRECT_SHLOKA_MEANING",
        restorable: true,
        evidence: `Direct concepts: ${ver.matchedConcepts.slice(0, 4).join(", ")}`,
      });
      continue;
    }

    // Check broader bilingual pairs missed by strict Mission 66 validator
    const pairHits: string[] = [];
    for (const [enRx, teRx, label] of EXTRA_BILINGUAL_PAIRS) {
      if (enRx.test(en) && teRx.test(sent)) {
        pairHits.push(label);
      }
    }
    if (pairHits.length > 0) {
      results.push({
        coordinate: record.coordinate,
        sentence: sent,
        category: "CORRECT_UNRECOGNIZED_BY_VALIDATOR",
        restorable: true,
        evidence: `Bilingual lexical alignment: ${pairHits.join(", ")}`,
      });
      continue;
    }

    if (STORY_SENT_RX.test(sent)) {
      results.push({
        coordinate: record.coordinate,
        sentence: sent,
        category: "RELEVANT_STORY_CONTEXT",
        restorable: true,
        evidence: `Sarga ${record.kanda}.${record.sarga} narrative/dialogue context`,
      });
      continue;
    }

    if (props.skMatchedWords.some((w) => sent.includes(w.slice(0, 4)))) {
      results.push({
        coordinate: record.coordinate,
        sentence: sent,
        category: "DIRECT_SHLOKA_MEANING",
        restorable: true,
        evidence: "Sanskrit skTeVocab lexical alignment",
      });
      continue;
    }

    results.push({
      coordinate: record.coordinate,
      sentence: sent,
      category: sent.length < 25 ? "GENUINELY_UNSUPPORTED" : "UNCERTAIN_REVIEW_REQUIRED",
      restorable: false,
      evidence: ver.reasons.join(", ") || "Insufficient alignment with English/Sanskrit.",
    });
  }

  return results;
}
