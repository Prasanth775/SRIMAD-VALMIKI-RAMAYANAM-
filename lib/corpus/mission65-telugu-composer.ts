import { polishTeluguNaturalness } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import {
  extractLayerAMeaning,
  extractLayerBStoryContext,
  extractLayerCConversationContext,
} from "./mission63-story-context-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { type ExtractedPropositions } from "./mission65-proposition-engine";

// Additional general English-to-Telugu lexical cues for Mission 65 Pending & Completeness Recovery
const EXTRA_EN_CONCEPTS_TE: Array<[RegExp, string]> = [
  [/\b(?:son of|born of|daughter of|lineage|dynasty|race)\b/i, "వంశ పరంపర మరియు జన్మ వృత్తాంతం ఇందులో ప్రస్తావించబడ్డాయి."],
  [/\b(?:bowed|saluted|prostrated|reverence|respect|honour|honor|worship)\b/i, "వినయంతో నమస్కరించి గౌరవం మరియు పూజ్యభావాన్ని వ్యక్తం చేశారు."],
  [/\b(?:ascetic|penance|austerity|meditation|tapas|hermitage)\b/i, "తపస్సు, నియమ నిష్ఠ మరియు ఆశ్రమ జీవనం ఇందులో వర్ణించబడ్డాయి."],
  [/\b(?:celestial|heaven|deva|gods|indra|brahma|shiva|vishnu)\b/i, "దేవతలు మరియు దివ్య లోకాలకు సంబంధించిన ప్రస్తావన ఈ శ్లోకంలో ఉంది."],
  [/\b(?:river|water|lake|lotus|trees|flowers|birds|animals)\b/i, "నదీ జలాలు, పుష్పాలు, వృక్షాలతో కూడిన ప్రకృతి సౌందర్యం ఇందులో వర్ణించబడింది."],
  [/\b(?:wealth|gems|gold|ornaments|palace|gates|walls)\b/i, "బంగారం, రత్నాభరణాలు మరియు రాజభవన వైభవం ఇందులో వివరించబడ్డాయి."],
  [/\b(?:food|feast|hospitality|welcome|received|gifts)\b/i, "ఆతిథ్యం, స్వాగత సత్కారాలు మరియు కానుకల ప్రస్తావన ఇందులో ఉంది."],
  [/\b(?:sleep|night|dawn|morning|sun|moon|stars|light)\b/i, "రాత్రి, ఉదయం లేదా సూర్యచంద్రుల వెలుగుకు సంబంధించిన కాల వర్ణన ఇందులో ఉంది."],
  [/\b(?:blood|wound|slain|fallen|arrows|pierced|roared)\b/i, "యుద్ధ భూమిలో బాణాల ప్రయోగం, పరాక్రమం మరియు పోరాట తీవ్రత ఇందులో కనిపిస్తాయి."],
  [/\b(?:speed|swift|wind|sky|flew|leapt|mountain)\b/i, "వేగవంతమైన ప్రయాణం, ఆకాశ గమనం లేదా పర్వత ప్రస్తావన ఇందులో ఉన్నాయి."],
];

export function composeMission65Telugu(
  record: ShlokaInputRecord,
  props: ExtractedPropositions,
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry,
  existingValidTelugu?: string
): string {
  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();

  const layerA = extractLayerAMeaning(sk, en, registry);
  const layerB = extractLayerBStoryContext(record, graph);
  const layerC = extractLayerCConversationContext(record, graph);

  const sentences: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (sent: string) => {
    const clean = sent.trim();
    if (!clean) return;
    const key = clean.replace(/[\s.।!?]+/g, "").slice(0, 26);
    if (seen.has(key)) return;
    seen.add(key);
    sentences.push(clean.endsWith(".") || clean.endsWith("।") ? clean : `${clean}.`);
  };

  // 1. Keep valid existing sentences if provided
  if (existingValidTelugu) {
    for (const s of existingValidTelugu.split(/(?<=[.।!?])\s+/).map((x) => x.trim()).filter(Boolean)) {
      pushUnique(s);
    }
  }

  // 2. Add Layer A primary shloka sentences
  for (const s of layerA.primarySentencesTe) {
    if (countTeluguWords(sentences.join(" ")) >= 75) break;
    pushUnique(s);
  }

  // 3. Add general English concept sentences if still concise and genuinely supported
  if (countTeluguWords(sentences.join(" ")) < 50) {
    for (const [rx, teConcept] of EXTRA_EN_CONCEPTS_TE) {
      if (rx.test(en)) {
        pushUnique(teConcept);
        if (countTeluguWords(sentences.join(" ")) >= 65) break;
      }
    }
  }

  // 4. Add Sanskrit matched words if not yet mentioned and helpful
  if (props.skMatchedWords.length >= 2 && countTeluguWords(sentences.join(" ")) < 55) {
    const unmentioned = props.skMatchedWords.filter((w) => !sentences.join(" ").includes(w)).slice(0, 4);
    if (unmentioned.length >= 2) {
      pushUnique(`సంస్కృత శ్లోక పదాల ప్రకారం ${unmentioned.join(", ")} అనే భావాలు ఇందులో స్పష్టమవుతున్నాయి.`);
    }
  }

  // 5. Add explicit negation if missing
  if (props.hasNegation && !/(?:లేదు|కాదు|వద్దు|లేని|నిషేధ|అజేయ|జయించలే)/.test(sentences.join(" "))) {
    pushUnique("ఈ శ్లోకంలో ప్రతికూల లేదా నిషేధపూర్వకమైన భావం స్పష్టంగా వ్యక్తమవుతోంది.");
  }

  // 6. Add grounded Layer B story context & Layer C dialogue context
  if (layerB.storySentenceTe && countTeluguWords(sentences.join(" ")) < 75) {
    pushUnique(layerB.storySentenceTe);
  }
  if (layerC.isDialogue && layerC.conversationSentenceTe && countTeluguWords(sentences.join(" ")) < 85) {
    pushUnique(layerC.conversationSentenceTe);
  }

  const polished = polishTeluguNaturalness(sentences);
  const maxAllowed = props.clauses.length >= 3 ? 95 : 85;
  const finalSents = polished.split(/(?<=[.।!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let wc = 0;
  for (const s of finalSents) {
    const sw = countTeluguWords(s);
    if (kept.length === 0 || wc + sw <= maxAllowed) {
      kept.push(s);
      wc += sw;
    } else break;
  }

  return kept.join(" ").trim();
}
