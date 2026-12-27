import { buildInspectableSemanticGraph } from "./semantic-graph-builder";
import type { BilingualSemanticRecord, TeacherShlokaGuide } from "./types";

const LIFE_LESSON_ANCHORS: Array<{
  pattern: RegExp;
  te: string;
  en: string;
}> = [
  {
    pattern: /सत्य|satya|truth/i,
    te: "సత్యనిష్ఠ మరియు ఇచ్చిన మాటను నిలబెట్టుకోవడం ధర్మబద్ధమైన జీవనానికి పునాది అని ఈ శ్లోకం గుర్తుచేస్తుంది.",
    en: "This verse highlights steadfast truthfulness and keeping one's word as a foundation of righteous conduct.",
  },
  {
    pattern: /धर्म|dharma|righteous/i,
    te: "కష్టసమయాల్లోనూ ధర్మాన్ని విడిచిపెట్టకుండా కర్తవ్యాన్ని నిర్వర్తించాలని ఈ శ్లోకం సూచిస్తుంది.",
    en: "This verse points toward upholding dharma and duty even in demanding circumstances.",
  },
  {
    pattern: /तपः|तपस्वी|स्वध्याय|ascetic|study/i,
    te: "నిరంతర సాధన, సంయమనం మరియు జ్ఞానాన్వేషణ మనిషిని ఉన్నత స్థితికి చేర్చుతాయని తెలుపుతుంది.",
    en: "This verse reflects how disciplined self-restraint and continuous study elevate character.",
  },
  {
    pattern: /शरण|भय|धैर्य|courage|fear|refuge/i,
    te: "భయాన్ని వీడి ధైర్యంతో ధర్మమార్గంలో నిలబడటం వివేకవంతుల లక్షణమని సూచిస్తుంది.",
    en: "This verse encourages steadiness of mind and courage in the face of fear.",
  },
];

/**
 * Phase 4: Builds cleanly separated Teacher AI layers (A-E) from the inspectable
 * semantic graph and direct bilingual meaning without mixing commentary into translation.
 */
export function buildTeacherShlokaGuide(params: {
  coordinate: string;
  sourceSanskrit: string;
  bilingualRecord?: BilingualSemanticRecord | null;
}): TeacherShlokaGuide {
  const { coordinate, sourceSanskrit, bilingualRecord } = params;
  const { graph } = buildInspectableSemanticGraph({ coordinate, sourceSanskrit });

  const directMeaningTe = bilingualRecord?.teluguMeaning || "";
  const directMeaningEn = bilingualRecord?.englishMeaning || "";

  // B. Difficult word & phrase explanations (compounds, verbs, inflected nouns/adjectives)
  const difficultPhrases: TeacherShlokaGuide["difficultPhrases"] = [];
  const seen = new Set<string>();

  for (const comp of graph.compounds) {
    if (seen.has(comp.token)) continue;
    seen.add(comp.token);
    difficultPhrases.push({
      sanskrit: comp.token,
      grammar: `${comp.samasaType} samasa (${comp.parts.join(" + ")})`,
      te: comp.meaningTe,
      en: comp.meaningEn,
    });
  }

  for (const tok of graph.tokens) {
    if (seen.has(tok.normalized)) continue;
    if (!tok.meaningEn && !tok.meaningTe) continue;
    if (tok.selectedPos === "indeclinable" && tok.normalized.length <= 2) continue;
    seen.add(tok.normalized);
    const vibText = tok.selectedVibhakti ? `Vibhakti ${tok.selectedVibhakti}` : "";
    const lakText = tok.selectedLakara ? `Lakara ${tok.selectedLakara}` : "";
    const grammar = [tok.selectedPos, vibText, lakText].filter(Boolean).join(" · ");
    difficultPhrases.push({
      sanskrit: tok.normalized,
      grammar,
      te: tok.meaningTe || "—",
      en: tok.meaningEn || "—",
    });
    if (difficultPhrases.length >= 12) break;
  }

  // Phrase-by-Phrase Breakdown (group verse tokens into natural 3-4 word pedagogical chunks)
  const phraseByPhrase: NonNullable<TeacherShlokaGuide["phraseByPhrase"]> = [];
  for (let i = 0; i < graph.tokens.length; i += 4) {
    const chunk = graph.tokens.slice(i, i + 4);
    const sanskritPhrase = chunk.map((t) => t.surface).join(" ");
    const teParts = chunk.map((t) => t.meaningTe).filter((x): x is string => Boolean(x));
    const enParts = chunk.map((t) => t.meaningEn).filter((x): x is string => Boolean(x));
    if (teParts.length > 0 || enParts.length > 0) {
      phraseByPhrase.push({
        sanskritPhrase,
        te: teParts.length > 0 ? teParts.join(" · ") : "సందర్భ పరిశీలనలో ఉంది",
        en: enParts.length > 0 ? enParts.join(" · ") : "Under lexical review",
      });
    }
  }

  // C. Anvaya & grammar explanation
  const anvayaReadable = graph.anvayaOrder.join(" → ");
  const grammarNotesTe: string[] = [];
  const grammarNotesEn: string[] = [];

  if (graph.subject.sanskrit) {
    grammarNotesTe.push(`కర్త (Subject): ${graph.subject.sanskrit} (${graph.subject.te || "సూచితము"})`);
    grammarNotesEn.push(`Subject: ${graph.subject.sanskrit} (${graph.subject.en || "inferred"})`);
  }
  if (graph.predicate.sanskrit) {
    grammarNotesTe.push(`ప్రధాన క్రియ (Predicate): ${graph.predicate.sanskrit} (${graph.predicate.te || "క్రియ"})`);
    grammarNotesEn.push(`Main Predicate: ${graph.predicate.sanskrit} (${graph.predicate.en || "action"})`);
  }
  if (graph.object.sanskrit) {
    grammarNotesTe.push(`కర్మ (Object): ${graph.object.sanskrit} (${graph.object.te || "వస్తువు/వ్యక్తి"})`);
    grammarNotesEn.push(`Object: ${graph.object.sanskrit} (${graph.object.en || "target"})`);
  }
  if (graph.compounds.length > 0) {
    grammarNotesTe.push(`సమాసాలు (Compounds): ${graph.compounds.map((c) => `${c.token} (${c.samasaType})`).join(", ")}`);
    grammarNotesEn.push(`Compounds: ${graph.compounds.map((c) => `${c.token} (${c.samasaType})`).join(", ")}`);
  }

  // D. Simple teacher-style explanation (honest about what is resolved vs unresolved)
  const resolvedCount = graph.tokens.filter((t) => t.meaningEn || t.meaningTe).length;
  const unresolvedCount = graph.unresolvedAmbiguities.length;
  const teacherExplanationTe = directMeaningTe
    ? `ఈ శ్లోకంలో ${resolvedCount} సంస్కృత పదాల ఆధారంగా అర్థం స్పష్టమవుతోంది. ${
        graph.subject.te ? `ప్రధానంగా ${graph.subject.te} గారి ` : ""
      }${graph.predicate.te ? `${graph.predicate.te} అనే క్రియ` : "భావము"} ఇక్కడ వివరించబడింది.${
        unresolvedCount > 0 ? ` (${unresolvedCount} పదాల వ్యాకరణ/అర్థ సందేహాలు ఇంకా సమీక్షలో ఉన్నాయి.)` : ""
      }`
    : `ఈ శ్లోకంలో ${unresolvedCount} సంస్కృత పదాలకు ఖచ్చితమైన స్థానిక ఆధారాలు తగినంతగా లేవు కాబట్టి పూర్తి తాత్పర్యం ఇవ్వలేదు.`;

  const teacherExplanationEn = directMeaningEn
    ? `From ${resolvedCount} grounded Sanskrit tokens in this verse, the core thought centers on ${
        graph.subject.en || "the subject"
      }${graph.predicate.en ? ` and the action "${graph.predicate.en}"` : ""}.${
        unresolvedCount > 0 ? ` (${unresolvedCount} token(s) still carry lexical or parse ambiguity.)` : ""
      }`
    : `Insufficient verified local evidence for ${unresolvedCount} token(s) in this verse, so a full meaning is not fabricated.`;

  // E. Optional practical life lesson (only when supported by verse content)
  let lifeLessonTe: string | null = null;
  let lifeLessonEn: string | null = null;
  const combinedSource = `${sourceSanskrit} ${directMeaningEn}`;
  for (const anchor of LIFE_LESSON_ANCHORS) {
    if (anchor.pattern.test(combinedSource)) {
      lifeLessonTe = anchor.te;
      lifeLessonEn = anchor.en;
      break;
    }
  }

  return {
    coordinate,
    directMeaningTe,
    directMeaningEn,
    difficultPhrases,
    phraseByPhrase,
    anvayaAndGrammar: {
      anvayaOrder: graph.anvayaOrder,
      anvayaReadable,
      grammarNotesTe,
      grammarNotesEn,
    },
    teacherExplanationTe,
    teacherExplanationEn,
    lifeLessonTe,
    lifeLessonEn,
    semanticGraph: graph,
  };
}
