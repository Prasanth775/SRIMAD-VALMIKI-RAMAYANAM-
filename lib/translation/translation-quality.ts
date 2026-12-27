import type { UniversalTranslationStatus } from "./translation-cache";

export interface QualityEvaluationInput {
  translatedText: string;
  targetLanguage: string;
  status: UniversalTranslationStatus;
  unresolvedTerms: string[];
  referenceText?: string;
}

export interface QualityEvaluationResult {
  isValidScript: boolean;
  isComplete: boolean;
  hasLanguageLeakage: boolean;
  semanticSimilarity: number | null;
  qualityScore: number;
  issues: string[];
}

function tokenizeWords(text: string): Set<string> {
  return new Set(
    (text || "")
      .toLowerCase()
      .replace(/[.,!?;:'"()\[\]।॥\-–—]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1)
  );
}

export function evaluateTranslationQuality(
  input: QualityEvaluationInput
): QualityEvaluationResult {
  const text = (input.translatedText || "").trim();
  const issues: string[] = [];

  let isValidScript = text.length > 0;
  let hasLanguageLeakage = false;

  if (input.targetLanguage === "te") {
    const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
    const hasEnglishSentenceLeak = /[A-Za-z]{4,}\s+[A-Za-z]{4,}/.test(text);
    if (!hasTelugu) {
      isValidScript = false;
      issues.push("Missing Telugu Unicode script in target output.");
    }
    if (hasEnglishSentenceLeak && input.status !== "PARTIAL" && input.status !== "UNAVAILABLE") {
      hasLanguageLeakage = true;
      issues.push("Detected English phrase leakage in Telugu translation.");
    }
  } else if (input.targetLanguage === "en") {
    const hasLatin = /[A-Za-z]/.test(text);
    const hasTeluguLeak = /[\u0C00-\u0C7F]{2,}/.test(text);
    if (!hasLatin) {
      isValidScript = false;
      issues.push("Missing Latin/English characters in target output.");
    }
    if (hasTeluguLeak) {
      hasLanguageLeakage = true;
      issues.push("Detected Telugu script leakage in English translation.");
    }
  }

  const isComplete =
    (input.status === "APPROVED" || input.status === "GENERATED") &&
    input.unresolvedTerms.length === 0 &&
    !hasLanguageLeakage &&
    isValidScript;

  if (!isComplete) {
    issues.push(`Translation status is ${input.status} (${input.unresolvedTerms.length} unresolved terms).`);
  }

  let semanticSimilarity: number | null = null;
  if (input.referenceText && input.referenceText.trim().length > 0) {
    const a = tokenizeWords(text);
    const b = tokenizeWords(input.referenceText);
    if (a.size > 0 && b.size > 0) {
      let inter = 0;
      a.forEach((tok) => {
        if (b.has(tok)) inter++;
      });
      const union = a.size + b.size - inter;
      semanticSimilarity = union === 0 ? 0 : Number((inter / union).toFixed(3));
    }
  }

  let qualityScore = 0;
  if (isValidScript) qualityScore += 0.4;
  if (!hasLanguageLeakage) qualityScore += 0.2;
  if (isComplete) qualityScore += 0.3;
  if (semanticSimilarity !== null) {
    qualityScore += 0.1 * semanticSimilarity;
  } else if (isComplete) {
    qualityScore += 0.1;
  }

  return {
    isValidScript,
    isComplete,
    hasLanguageLeakage,
    semanticSimilarity,
    qualityScore: Number(Math.min(1, qualityScore).toFixed(3)),
    issues,
  };
}
