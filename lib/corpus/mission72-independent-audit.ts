import { type UnifiedKnowledgeRegistry } from "./mission56-universal-engine";
import { countTeluguWords } from "./mission60-word-standard";
import { verifyThreeSourceMatch } from "./mission62-flexible-match-engine";
import { type RamayanaStoryGraph, type ShlokaInputRecord } from "./mission63-story-graph";
import { extractFullPropositions } from "./mission65-proposition-engine";
import { resolveCharactersWithAmbiguity } from "./mission70-character-resolution";
import { auditPropositionCompleteness70 } from "./mission70-proposition-deep-audit";

export interface CircularValidationFinding {
  pair: string;
  circular: boolean;
  reason: string;
  evidenceSource: string;
}

export interface IndependentTeluguQualityResult {
  score: number; // heuristic estimate 0..1
  templateBoilerplateCount: number;
  hasEnglishLeak: boolean;
  hasRepetition: boolean;
  awkwardCalqueDetected: boolean;
  avgWordsPerSentence: number;
  issues: string[];
}

export type PropositionAuditLabel =
  | "DIRECTLY_SUPPORTED_BY_SANSKRIT"
  | "SUPPORTED_BY_ENGLISH"
  | "VERIFIED_STORY_CONTEXT"
  | "VALID_SEMANTIC_PARAPHRASE"
  | "DUPLICATE_PROPOSITION"
  | "UNSUPPORTED_ADDITION"
  | "CONTRADICTORY_PROPOSITION"
  | "UNCERTAIN_REVIEW_REQUIRED";

const TEMPLATE_BOILERPLATES = [
  /ఈ శ్లోకంలో వర్ణించబడిన విశేషణాలు మరియు గుణాలు స్పష్టంగా తెలియజేయబడ్డాయి/,
  /ఇందులో ముఖ్యమైన అభ్యర్థన, ఆదేశం లేదా ప్రశ్న స్పష్టంగా వ్యక్తమవుతోంది/,
  /ఈ భావం ఎంతో స్పష్టంగా మరియు ప్రధానంగా నొక్కి చెప్పబడింది/,
  /ఈ విషయంలో స్పష్టమైన నిషేధం లేదా ప్రతికూల భావం వ్యక్తమవుతోంది/,
  /ఈ శ్లోకంలో తగిన కారణం మరియు ఆ తర్వాత చేయవలసిన పరిణామం వివరించబడ్డాయి/,
  /ఇందులో ఒకటి కంటే ఎక్కువ ముఖ్యమైన చర్యలు వరుసగా వివరించబడ్డాయి/,
];

export function auditCircularValidation72(): CircularValidationFinding[] {
  return [
    {
      pair: "recoverDeepPropositions71 <-> auditPropositionCompleteness70",
      circular: true,
      reason:
        "recoverDeepPropositions71 inserts fixed template sentences from DIMENSION_TELUGU_TEMPLATES whose keywords directly satisfy auditPropositionCompleteness70 regexes without verifying lexical translation of the specific adjective/action.",
      evidenceSource: "lib/corpus/mission71-deep-proposition-recovery.ts vs mission70-proposition-deep-audit.ts",
    },
    {
      pair: "runEngine11TeluguNaturalness <-> evaluateAcceptanceGate71",
      circular: true,
      reason:
        "runEngine11TeluguNaturalness returns 0.94 whenever Telugu script is present with no >=5-letter English words and no exact duplicate sentence, causing 1.000 naturalness pass rate across all Mission 71 benchmarks.",
      evidenceSource: "lib/corpus/mission68-telugu-naturalness-engine.ts vs mission71-acceptance-gate.ts",
    },
    {
      pair: "recoverStoryGap71 <-> retrieveRankedStoryContext70",
      circular: false,
      reason:
        "Story gap recovery checks verifyThreeSourceMatch for character hallucinations before attaching candidateSentenceTe, though both rely on the same Sarga node.",
      evidenceSource: "lib/corpus/mission71-story-gap-recovery.ts",
    },
    {
      pair: "resolveCharactersWithAmbiguity <-> auditRecordHallucinations",
      circular: false,
      reason:
        "Character resolution uses alias/dialogue continuity independently of Mission 62/65 Telugu character pattern matching.",
      evidenceSource: "lib/corpus/mission70-character-resolution.ts vs mission65-hallucination-audit.ts",
    },
  ];
}

export function evaluateIndependentTeluguQuality72(teluguText: string): IndependentTeluguQualityResult {
  const te = (teluguText || "").trim();
  const sents = te.split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const wc = countTeluguWords(te);
  const issues: string[] = [];

  let templateBoilerplateCount = 0;
  for (const s of sents) {
    if (TEMPLATE_BOILERPLATES.some((rx) => rx.test(s))) {
      templateBoilerplateCount++;
    }
  }
  if (templateBoilerplateCount > 0) issues.push(`TEMPLATE_BOILERPLATE:${templateBoilerplateCount}`);

  const hasEnglishLeak = /[a-zA-Z]{4,}/.test(te);
  if (hasEnglishLeak) issues.push("ENGLISH_LEAK");

  const unique = new Set(sents.map((s) => s.replace(/[\s.।!?]+/g, "")));
  const hasRepetition = sents.length > 1 && unique.size < sents.length;
  if (hasRepetition) issues.push("REPEATED_SENTENCE");

  const awkwardCalqueDetected = /అనే వివరాలు స్పష్టమవుతున్నాయి|అనే అంశాలు స్పష్టమవుతున్నాయి/.test(te);
  if (awkwardCalqueDetected) issues.push("AWKWARD_CALQUE_PATTERN");

  const avgWordsPerSentence = sents.length > 0 ? Number((wc / sents.length).toFixed(1)) : 0;
  if (avgWordsPerSentence > 0 && avgWordsPerSentence < 4) issues.push("FRAGMENTED_SHORT_SENTENCES");

  let score = 0.95;
  score -= templateBoilerplateCount * 0.12;
  if (hasEnglishLeak) score -= 0.25;
  if (hasRepetition) score -= 0.2;
  if (awkwardCalqueDetected) score -= 0.08;
  if (!/[\u0C00-\u0C7F]/.test(te)) score = 0;

  return {
    score: Number(Math.max(0, Math.min(1, score)).toFixed(3)),
    templateBoilerplateCount,
    hasEnglishLeak,
    hasRepetition,
    awkwardCalqueDetected,
    avgWordsPerSentence,
    issues,
  };
}

export function classifyAddedSentence72(
  record: ShlokaInputRecord,
  sentence: string,
  earlierSentences: string[],
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
): PropositionAuditLabel {
  const clean = sentence.trim();
  const norm = clean.replace(/[\s.।!?]+/g, "");
  if (earlierSentences.some((e) => e.replace(/[\s.।!?]+/g, "") === norm)) {
    return "DUPLICATE_PROPOSITION";
  }

  const sk = (record.uploadedSanskrit || "").trim();
  const en = [record.englishExplanation || "", record.englishTranslation || ""].filter(Boolean).join(" ").trim();
  const ver = verifyThreeSourceMatch(sk, en, clean, registry, record.matchType);

  if (ver.hallucinatedCharacters.length > 0) {
    return "CONTRADICTORY_PROPOSITION";
  }

  if (/(?:కాండలోని|సర్గలో|కథాభాగంలో|వృత్తాంతం కొనసాగుతోంది|సంభాషణ)/.test(clean)) {
    const sargaNode = graph.sargas.get(`${record.kanda}.${record.sarga}`);
    return sargaNode ? "VERIFIED_STORY_CONTEXT" : "UNSUPPORTED_ADDITION";
  }

  const props = extractFullPropositions(record, graph, registry);
  if (props.skMatchedWords.some((w) => clean.includes(w.slice(0, 4))) || /సంస్కృత మూలం/.test(clean)) {
    return "DIRECTLY_SUPPORTED_BY_SANSKRIT";
  }

  if (ver.valid && ver.matchedConcepts.length > 0) {
    return "SUPPORTED_BY_ENGLISH";
  }

  if (TEMPLATE_BOILERPLATES.some((rx) => rx.test(clean))) {
    // Supported only if English actually has matching proposition, otherwise uncertain/template
    const propAudit = auditPropositionCompleteness70(record, clean, graph, registry);
    return propAudit.coveredDimensions.length > 0 ? "VALID_SEMANTIC_PARAPHRASE" : "UNSUPPORTED_ADDITION";
  }

  return ver.matchedConcepts.length > 0 ? "VALID_SEMANTIC_PARAPHRASE" : "UNCERTAIN_REVIEW_REQUIRED";
}

export function runIndependentAdversarialTests72(
  graph: RamayanaStoryGraph,
  registry: UnifiedKnowledgeRegistry
) {
  const baseRec: ShlokaInputRecord = {
    coordinate: "4.11.3",
    kanda: 4,
    kandaName: "Kishkindha Kanda",
    sarga: 11,
    shloka: 3,
    uploadedSanskrit:
      "वालिनः पौरुषं यत्तद्यच्च वीर्यं धृतिश्च या। तन्ममैकमनाश्श्रुत्वा विधत्स्व यदनन्तरम्4.11.3।।",
    englishExplanation:
      "Listen with single-minded attention as I tell of Vali's manliness, valour and fortitude, and then do what should be done thereafter.",
    matchType: "THEMATIC",
  };

  const negRec: ShlokaInputRecord = {
    coordinate: "4.11.76",
    kanda: 4,
    kandaName: "Kishkindha Kanda",
    sarga: 11,
    shloka: 76,
    uploadedSanskrit:
      "तमजय्यमधृष्यं च वानरेन्द्रममर्षणम्। विचिन्तयन्न मुञ्चामि ऋश्यमूकमहन्विमम्4.11.76।।",
    englishExplanation:
      "'Thinking that this indignant, invincible lord of the monkeys, cannot be overpowered, I have not stepped out of Rishyamuka.",
    matchType: "THEMATIC",
  };

  // 1. Character substitution adversarial test
  const charSubVer = verifyThreeSourceMatch(
    baseRec.uploadedSanskrit,
    baseRec.englishExplanation,
    "రావణుడు వాలి పౌరుషం గురించి విన్నాడు.",
    registry
  );

  // 2. Negation reversal adversarial test
  const negRevVer = verifyThreeSourceMatch(
    negRec.uploadedSanskrit,
    negRec.englishExplanation,
    "ఋష్యమూక పర్వతాన్ని విడిచి బయటకు వెళ్ళాడు.",
    registry
  );

  // 3. Repeated sentence adversarial test
  const repQuality = evaluateIndependentTeluguQuality72(
    "వాలి పౌరుషం గురించి వినండి. వాలి పౌరుషం గురించి వినండి."
  );

  // 4. Wrong incident / boilerplate adversarial test
  const wrongIncVer = verifyThreeSourceMatch(
    baseRec.uploadedSanskrit,
    baseRec.englishExplanation,
    "ముహూర్తంలో సీతాదేవి లంకలో అశోకవనంలో ఉంది.",
    registry
  );

  // 5. Missing propositions adversarial test
  const missingPropAudit = auditPropositionCompleteness70(
    negRec,
    "ఈ శ్లోకంలో వానరుల గురించిన ప్రస్తావన ఉంది.",
    graph,
    registry
  );

  const charAmbig = resolveCharactersWithAmbiguity(negRec, graph);

  return {
    characterSubstitutionCaught: !charSubVer.valid && charSubVer.hallucinatedCharacters.includes("Ravana"),
    negationOmissionFlagged: negRevVer.reasons.includes("NEGATION_OMITTED_OR_CONTRADICTED"),
    repeatedSentenceCaught: repQuality.hasRepetition && repQuality.score < 0.8,
    wrongIncidentCaught: !wrongIncVer.valid && wrongIncVer.hallucinatedCharacters.includes("Sita"),
    missingPropositionsCaught: missingPropAudit.missingDimensions.includes("NEGATION_RESTRICTION"),
    ambiguousCharacterPreserved: charAmbig.ambiguous,
  };
}
