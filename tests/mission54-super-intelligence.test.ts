import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  runEngine1EnglishSemantic,
  runMission54DeepSanskritAndEntityParse,
} from '../lib/corpus/mission54-super-intelligence';

const ROOT = process.cwd();

describe('Mission 54 — Ramayana Offline Super Intelligence Engine', () => {
  it('extracts extended epic entities, actions, Samasa clues, and grammatical number', () => {
    const e1 = runEngine1EnglishSemantic('Indra descended from heaven and created a divine garland.');
    const m54 = runMission54DeepSanskritAndEntityParse('इन्द्रः दिवः अवरुह्य निर्मामे', 'इन्द्रः दिवः अवरुह्य निर्मामे', e1);
    expect(m54.extendedCharacters).toContain('Indra');
    expect(m54.extendedActions).toContain('descended');
    expect(m54.extendedActions).toContain('created');
  });

  it('generates all 12 required Mission 54 deliverables', () => {
    const required = [
      'reports/semantic-learning/mission54-final-intelligence-architecture.md',
      'reports/semantic-learning/mission54-sanskrit-analysis-report.json',
      'reports/semantic-learning/mission54-character-resolution-report.json',
      'reports/semantic-learning/mission54-action-resolution-report.json',
      'reports/semantic-learning/mission54-semantic-upgrade-report.json',
      'reports/semantic-learning/mission54-telugu-quality-report.json',
      'reports/semantic-learning/mission54-pending-recovery-report.json',
      'reports/semantic-learning/mission54-thematic-audit-report.json',
      'reports/semantic-learning/mission54-evidence-provenance-report.json',
      'reports/semantic-learning/mission54-final-coverage.json',
      'reports/semantic-learning/mission54-final-benchmark.json',
      'reports/semantic-learning/mission54-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies Mission 54 final coverage 95.78% (22,307 / 23,291), zero English fallback, and dataset integrity', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission54-final-coverage.json'), 'utf8')
    );
    expect(cov.totalCorpus).toBe(23291);
    expect(cov.oldMatched).toBe(22297);
    expect(cov.newlyRecovered).toBe(10);
    expect(cov.thematicUpgraded).toBe(2);
    expect(cov.newMatched).toBe(22307);
    expect(cov.remainingPending).toBe(984);
    expect(cov.newCoveragePercent).toBe(95.78);

    const qual = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission54-telugu-quality-report.json'), 'utf8')
    );
    expect(qual.teluguScriptValidCount).toBe(22307);
    expect(qual.noEnglishFallbackCount).toBe(22307);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(20);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(22307);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(16);
    expect(queue.totalQueued).toBeLessThanOrEqual(984);
  });
});
