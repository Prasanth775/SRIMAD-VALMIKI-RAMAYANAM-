import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  buildGroundedPartialExplanation,
  buildUnifiedKnowledgeRegistry,
} from '../lib/corpus/mission57-partial-engine';

const ROOT = process.cwd();

describe('Mission 57 — Final 960 Pending Shlokas Partial Meaning Recovery', () => {
  it('builds grounded Telugu PARTIAL explanations without internal labels or English fallback, and keeps colophons PENDING', () => {
    const reg = buildUnifiedKnowledgeRegistry(ROOT);
    const hit = buildGroundedPartialExplanation(
      {
        coordinate: '1.5.2',
        kanda: 1,
        sarga: 5,
        shloka: 2,
        uploadedSanskrit: 'सगरो नाम राजा',
        englishExplanation: 'Among them a king named Sagara got the ocean dug and his sons surrounded him.',
      },
      reg,
      undefined
    );
    expect(hit.matchCategory).toBe('PARTIAL');
    expect(hit.teluguMeaning).toBeTruthy();
    expect(hit.teluguMeaning).toMatch(/[\u0C00-\u0C7F]/);
    expect(hit.teluguMeaning).not.toMatch(/\b(PARTIAL|THEMATIC|SEMANTIC|EXACT|PENDING)\b/);

    const colophon = buildGroundedPartialExplanation(
      {
        coordinate: '1.1.100',
        kanda: 1,
        sarga: 1,
        shloka: 100,
        uploadedSanskrit: 'इत्यार्षे',
        englishExplanation: 'This is the end of the first sarga.',
      },
      reg,
      undefined
    );
    expect(colophon.matchCategory).toBe('PENDING');
    expect(colophon.teluguMeaning).toBeNull();
  });

  it('generates all 6 required Mission 57 reports and verifies 898 PARTIAL recoveries + 62 honest PENDING', () => {
    const required = [
      'reports/semantic-learning/mission57-final-report.md',
      'reports/semantic-learning/mission57-before-after-comparison.md',
      'reports/semantic-learning/mission57-partial-recovery-report.json',
      'reports/semantic-learning/mission57-unresolved-records.json',
      'reports/semantic-learning/mission57-evidence-audit.json',
      'reports/semantic-learning/mission57-quality-validation.json',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const rep = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission57-partial-recovery-report.json'), 'utf8')
    );
    expect(rep.originalPending).toBe(960);
    expect(rep.partialRecovered).toBe(898);
    expect(rep.stillPending).toBe(62);

    const val = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission57-quality-validation.json'), 'utf8')
    );
    expect(val.totalMatched).toBe(23229);
    expect(val.duplicateCoordinates).toBe(0);
    expect(val.internalLabelViolations).toBe(0);
    expect(val.englishFallbackViolations).toBe(0);
    expect(val.teluguScriptFailures).toBe(0);
    expect(val.newCoveragePercent).toBe(99.73);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(23);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(23229);
    expect(['EXACT', 'PARTIAL']).toContain(authoring.records['1.5.2'].matchType);
    expect(authoring.records['1.5.2'].provenance.humanVerified).toBe(false);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(19);
    expect(queue.totalQueued).toBeLessThanOrEqual(62);
  });
});
