import type { QualityEvaluationResult, ReconstructedMeaning, TeluguOutputType } from "./types";

/**
 * Module 17: Critical Quality Gate & Introductory-Phrase / Filler Rejection Evaluator
 */
export const PROHIBITED_FILLER_PATTERNS: RegExp[] = [
  /ఈ శ్లోకంలో/,
  /ఈ సంఘటనలో/,
  /ఈ సందర్భంలో/,
  /ఈ భాగంలో/,
  /సందర్భ ఆధారిత సూచన/,
  /పాక్షిక అర్థం:/,
  /సంబంధించిన సంఘటన లేదా వర్ణన/,
  /కథా ప్రవాహం ఇక్కడ కొనసాగుతోంది/,
  /వివరాలు ఇందులో కొనసాగాయి/,
  /అంశం ఇక్కడ ప్రధానంగా కనిపిస్తుంది/,
  /సంక్షిప్తంగా అందించడం జరిగింది/,
  /ఒక విషయం వివరించబడింది/,
  /కొన్ని అంశాలు ప్రస్తావించబడ్డాయి/,
  /ఈ సంఘటన కథలో ముఖ్యమైనది/,
  /వివరాలు కొనసాగుతున్నాయి/,
  /గురించిన ప్రధాన విషయం ఇక్కడ వర్ణించబడింది/,
  /అనే విశేషాలు ఇందులో స్పష్టంగా పేర్కొనబడ్డాయి/,
  /గురించిన ప్రస్తావన ఉంది/,
  /ఒక విషయాన్ని నిషేధించడం లేదా లేదని స్పష్టం చేయడం జరిగింది/,
  /ఒక షరతు లేదా పరిణామాన్ని కూడా ఇక్కడ ప్రస్తావించారు/,
  /దానికి గల కారణాన్ని కూడా వివరించారు/,
];

export function hasProhibitedFiller(text: string): boolean {
  return PROHIBITED_FILLER_PATTERNS.some((rx) => rx.test(text));
}

export function evaluateTeluguTranslationQuality(params: {
  teluguText: string;
  reconstructed: ReconstructedMeaning;
  outputType: TeluguOutputType;
}): QualityEvaluationResult {
  const { teluguText, reconstructed, outputType } = params;
  const reasons: string[] = [];
  const trimmed = (teluguText || "").trim();

  if (String(outputType) === "INSUFFICIENT_EVIDENCE" || !trimmed) {
    return {
      passed: false,
      status: "APPROXIMATE",
      confidence: 0,
      reviewRequired: true,
      reasons: ["insufficient_evidence_without_fabricating"],
    };
  }

  const teluguChars = (trimmed.match(/[\u0C00-\u0C7F]/g) || []).length;
  const latinChars = (trimmed.match(/[A-Za-z]/g) || []).length;

  if (teluguChars < 10) reasons.push("insufficient_telugu_output");
  if (latinChars > 0) reasons.push("latin_characters_detected");
  if (hasProhibitedFiller(trimmed)) reasons.push("prohibited_filler_detected");
  if (
    reconstructed.negated &&
    !/(లేదు|లేరు|లేవు|లేడు|కాదు|వద్దు|కూడదు|నిషేధ|లేదని|తెలియదు)/.test(trimmed)
  ) {
    reasons.push("missing_negation_in_telugu");
  }
  if (/(నును|నిను|(?<!దా|దీ|ధ్వ|ము|క|అగ్|శ)నిని|తోతో|లోనును|కును|కిను|లోతో|కితో|కుతో|స్వర్గంతో|అడవికితో)/.test(trimmed)) {
    reasons.push("telugu_case_suffix_error");
  }

  if (outputType === "EXACT_SEMANTIC" && reasons.length === 0) {
    const conf = Number(Math.min(0.92, 0.72 + reconstructed.knownRatio * 0.2).toFixed(2));
    return { passed: true, status: "MEDIUM_CONFIDENCE", confidence: conf, reviewRequired: true, reasons: ["exact_semantic_reconstruction"] };
  }

  if (outputType === "THEMATIC" && reasons.length === 0) {
    const conf = Number(Math.min(0.8, 0.5 + reconstructed.knownRatio * 0.3).toFixed(2));
    return { passed: true, status: "MEDIUM_CONFIDENCE", confidence: conf, reviewRequired: true, reasons: ["thematic_semantic_reconstruction"] };
  }

  if (outputType === "PARTIAL" && reasons.length === 0) {
    const conf = Number(Math.min(0.62, 0.38 + reconstructed.knownRatio * 0.25).toFixed(2));
    return { passed: true, status: "LOW_CONFIDENCE", confidence: conf, reviewRequired: true, reasons: ["partial_semantic_reconstruction"] };
  }

  if (String(outputType) === "LEXICAL_FRAGMENT" && reasons.length === 0) {
    const conf = Number(Math.min(0.45, 0.28 + reconstructed.knownRatio * 0.2).toFixed(2));
    return { passed: true, status: "LOW_CONFIDENCE", confidence: conf, reviewRequired: true, reasons: ["lexical_semantic_fragment"] };
  }

  return {
    passed: false,
    status: "APPROXIMATE",
    confidence: 0,
    reviewRequired: true,
    reasons: reasons.length > 0 ? reasons : ["quality_gate_rejected"],
  };
}
