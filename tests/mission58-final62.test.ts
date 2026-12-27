import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  buildUnifiedKnowledgeRegistry,
  recoverFinal62Record,
} from '../lib/corpus/mission58-final62-engine';

const ROOT = process.cwd();

describe('Mission 58 — Final 62 Pending Shlokas Partial Completion', () => {
  it('handles colophons and concept/lexicon partial reconstructions without English fallback', () => {
    const reg = buildUnifiedKnowledgeRegistry(ROOT);
    const colophon = recoverFinal62Record(
      {
        coordinate: '1.1.100',
        kanda: 1,
        kandaName: 'Bala Kanda',
        sarga: 1,
        shloka: 100,
        uploadedSanskrit: 'इत्यार्षे श्रीमद्रामायणे',
        englishExplanation: 'This is the end of the first sarga.',
      },
      reg
    );
    expect(colophon.classification).toBe('PARTIAL');
    expect(colophon.teluguMeaning).toContain('బాలకాండ');

    const concept = recoverFinal62Record(
      {
        coordinate: '1.9.15',
        kanda: 1,
        kandaName: 'Bala Kanda',
        sarga: 9,
        shloka: 15,
        uploadedSanskrit: 'नृपस्य वचनं श्रुत्वा',
        englishExplanation: "On hearing the king's words, distressed and frightened by rishi's power.",
      },
      reg
    );
    expect(concept.classification).toBe('PARTIAL');
    expect(concept.teluguMeaning).toMatch(/[\u0C00-\u0C7F]/);
  });

  it('generates all 5 required Mission 58 reports and achieves 99.94% coverage (23,278 / 23,291)', () => {
    const required = [
      'reports/semantic-learning/mission58-final-report.md',
      'reports/semantic-learning/mission58-recovery-details.json',
      'reports/semantic-learning/mission58-unresolved-records.json',
      'reports/semantic-learning/mission58-quality-audit.json',
      'reports/semantic-learning/mission58-before-after-comparison.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const det = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission58-recovery-details.json'), 'utf8')
    );
    expect(det.originalPending).toBe(62);
    expect(det.partialRecovered).toBe(49);
    expect(det.stillPending).toBe(13);

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission58-quality-audit.json'), 'utf8')
    );
    expect(audit.newMatched).toBe(23278);
    expect(audit.newCoveragePercent).toBe(99.94);
    expect(audit.duplicateCoordinates).toBe(0);
    expect(audit.allTeluguScriptValid).toBe(23278);
    expect(audit.allNoEnglishFallback).toBe(23278);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(24);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(23278);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(20);
    expect(queue.totalQueued).toBeLessThanOrEqual(13);
  });
});
