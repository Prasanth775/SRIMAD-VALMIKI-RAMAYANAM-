import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { countTeluguWords, standardizeTeluguMeaningTo50WordRange } from '../lib/corpus/mission60-word-standard';

const ROOT = process.cwd();

describe('Mission 60 — Strict 50-Word Telugu Meaning Standard', () => {
  it('preserves humanVerified records and trims >60 word explanations at sentence boundaries without filler', () => {
    const human = standardizeTeluguMeaningTo50WordRange({
      teluguMeaning: 'తపస్సు చేయు వాల్మీకి.',
      englishExplanation: 'Valmiki asked Narada in the forest.',
      humanVerified: true,
    });
    expect(human.updated).toBe(false);
    expect(human.method).toBe('PRESERVED_HUMAN');

    const longSentence = 'శ్రీరాముడు ధర్మాత్ముడు మరియు సత్యవాది మరియు పరాక్రమవంతుడు మరియు దయామయుడు మరియు శాంతచిత్తుడు. ';
    const trimmed = standardizeTeluguMeaningTo50WordRange({
      teluguMeaning: longSentence.repeat(7),
      englishExplanation: 'Rama is righteous.',
      humanVerified: false,
    });
    expect(trimmed.updated).toBe(true);
    expect(trimmed.method).toBe('TRIMMED_TO_RANGE');
    expect(trimmed.wordCount).toBeLessThanOrEqual(60);
  });

  it('generates all 6 required Mission 60 deliverables and validates 23,291 records', () => {
    const required = [
      'reports/semantic-learning/mission60-final-report.md',
      'reports/semantic-learning/mission60-english-telugu-alignment.json',
      'reports/semantic-learning/mission60-word-count-audit.json',
      'reports/semantic-learning/mission60-quality-report.json',
      'reports/semantic-learning/mission60-seven-kanda-samples.md',
      'reports/semantic-learning/mission60-ui-validation-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const wc = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission60-word-count-audit.json'), 'utf8')
    );
    expect(wc.totalProcessed).toBe(23291);
    expect(wc.in40To60 + wc.below40 + wc.above60).toBe(23291);
    expect(wc.above60).toBe(0);

    const qual = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission60-quality-report.json'), 'utf8')
    );
    expect(qual.teluguValidCount).toBe(23291);
    expect(qual.noEnglishFallbackCount).toBe(23291);
    expect(qual.humanVerifiedCount).toBe(242);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(26);
    expect(countTeluguWords(authoring.records['1.1.8'].teluguMeaning)).toBeGreaterThanOrEqual(20);
  });
});
