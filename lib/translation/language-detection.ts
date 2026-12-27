export type DetectedLanguageCode = "sa" | "te" | "en" | "hi" | "other";

export interface LanguageDetectionResult {
  language: DetectedLanguageCode;
  script: "devanagari" | "telugu" | "latin" | "mixed" | "unknown";
  confidence: number;
}

const SANSKRIT_MARKERS = /(॥|।|ः|म्\b|स्य\b|एषु\b|आत्\b|तथा|इति|एव|च\b|न\b|हि\b|राम|धर्म)/;

export function detectTextLanguage(text: string): LanguageDetectionResult {
  const cleaned = (text || "").trim();
  if (!cleaned) {
    return { language: "other", script: "unknown", confidence: 0 };
  }

  const teMatches = cleaned.match(/[\u0C00-\u0C7F]/g) || [];
  const devaMatches = cleaned.match(/[\u0900-\u097F]/g) || [];
  const latinMatches = cleaned.match(/[A-Za-z]/g) || [];

  const totalAlpha = teMatches.length + devaMatches.length + latinMatches.length;
  if (totalAlpha === 0) {
    return { language: "other", script: "unknown", confidence: 0 };
  }

  const teRatio = teMatches.length / totalAlpha;
  const devaRatio = devaMatches.length / totalAlpha;
  const latinRatio = latinMatches.length / totalAlpha;

  if (teRatio >= 0.5) {
    return { language: "te", script: "telugu", confidence: Number(teRatio.toFixed(2)) };
  }

  if (devaRatio >= 0.5) {
    const isSanskrit = SANSKRIT_MARKERS.test(cleaned);
    return {
      language: isSanskrit ? "sa" : "sa",
      script: "devanagari",
      confidence: Number(devaRatio.toFixed(2)),
    };
  }

  if (latinRatio >= 0.5) {
    return { language: "en", script: "latin", confidence: Number(latinRatio.toFixed(2)) };
  }

  return { language: "other", script: "mixed", confidence: 0.5 };
}
