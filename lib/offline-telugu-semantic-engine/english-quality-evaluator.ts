import type { QualityEvaluationResult, ReconstructedMeaning, SemanticOutputType } from "./types";

export const PROHIBITED_ENGLISH_FILLER_PATTERNS: RegExp[] = [
  /this verse mentions/i,
  /mentions about/i,
  /is mentioned here/i,
  /continues here/i,
  /described briefly here/i,
  /story flow continues/i,
  /translation unavailable/i,
  /\bThe subject\b/,
  /\b(to|in|by|of|from)\s+\1\b/i,
];

export function hasProhibitedEnglishFiller(text: string): boolean {
  return PROHIBITED_ENGLISH_FILLER_PATTERNS.some((rx) => rx.test(text));
}

export function evaluateEnglishTranslationQuality(params: {
  englishText: string;
  reconstructed: ReconstructedMeaning;
  outputType: SemanticOutputType;
}): QualityEvaluationResult {
  const { englishText, reconstructed, outputType } = params;
  const reasons: string[] = [];
  const trimmed = (englishText || "").trim();

  if (String(outputType) === "INSUFFICIENT_EVIDENCE" || !trimmed) {
    return {
      passed: false,
      status: "APPROXIMATE",
      confidence: 0,
      reviewRequired: true,
      reasons: ["insufficient_evidence_without_fabricating"],
    };
  }

  const latinChars = (trimmed.match(/[A-Za-z]/g) || []).length;
  const nonAsciiIndic = (trimmed.match(/[\u0900-\u097F\u0C00-\u0C7F]/g) || []).length;

  if (latinChars < 12) reasons.push("insufficient_english_output");
  if (nonAsciiIndic > 0) reasons.push("indic_script_leakage_in_english");
  if (hasProhibitedEnglishFiller(trimmed)) reasons.push("prohibited_english_filler");
  if (
    reconstructed.negated &&
    !/\b(not|no|never|neither|nor|without|cannot)\b/i.test(trimmed)
  ) {
    reasons.push("missing_negation_in_english");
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
