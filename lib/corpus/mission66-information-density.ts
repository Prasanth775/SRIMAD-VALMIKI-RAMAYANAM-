import { countTeluguWords } from "./mission60-word-standard";
import { type SentenceLevelAuditResult } from "./mission66-sentence-audit";

export interface InformationDensityResult {
  wordCount: number;
  supportedSentenceCount: number;
  distinctMeaningRatio: number; // supported / total sentences
  wordsPerSupportedSentence: number;
  isLowDensityLong: boolean;
  isIncompleteShort: boolean;
}

export function evaluateInformationDensity(
  teluguText: string,
  sentenceAudit: SentenceLevelAuditResult
): InformationDensityResult {
  const wc = countTeluguWords(teluguText);
  const totalSents = Math.max(1, sentenceAudit.sentences.length);
  const supported =
    sentenceAudit.directCount +
    sentenceAudit.storyCount +
    sentenceAudit.dialogueCount +
    sentenceAudit.significanceCount;

  const distinctMeaningRatio = Number((supported / totalSents).toFixed(3));
  const wordsPerSupportedSentence = supported > 0 ? Number((wc / supported).toFixed(1)) : wc;

  const isLowDensityLong = wc > 55 && (sentenceAudit.repeatedCount > 0 || distinctMeaningRatio < 0.7);
  const isIncompleteShort = wc < 25 || sentenceAudit.directCount === 0;

  return {
    wordCount: wc,
    supportedSentenceCount: supported,
    distinctMeaningRatio,
    wordsPerSupportedSentence,
    isLowDensityLong,
    isIncompleteShort,
  };
}
