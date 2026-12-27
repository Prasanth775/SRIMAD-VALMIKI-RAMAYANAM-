import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  extractMission55BreakthroughSignals,
  loadGroundedSanskritTeluguLexicon,
  runEngine1EnglishSemantic,
} from '../lib/corpus/mission55-breakthrough';

const ROOT = process.cwd();

describe('Mission 55 — Ultimate Offline Ramayana Intelligence Breakthrough', () => {
  it('loads Mission 35 array vocab + Mission 38 grounded lexicon and resolves secondary entities & neuter scene pronouns', () => {
    const { vocabMap, m35Count, m38Count } = loadGroundedSanskritTeluguLexicon(ROOT);
    expect(m35Count).toBe(285);
    expect(m38Count).toBe(285);
    expect(vocabMap.size).toBeGreaterThanOrEqual(285);

    const e1 = runEngine1EnglishSemantic('It was embellished with tributary kings and merchants.');
    const sig = extractMission55BreakthroughSignals('अयोध्यायां राजभिः', 'अयोध्यायां राजभिः', e1, vocabMap, 'Ayodhya');
    expect(sig.hasNeuterScenePronoun).toBe(true);
    expect(sig.resolvedSceneLocations).toContain('Ayodhya');
    expect(sig.secondaryEntities).toContain('Ayodhya');
  });

  it('generates all 17 required Mission 55 deliverables', () => {
    const required = [
      'reports/semantic-learning/mission55-root-cause-analysis.md',
      'reports/semantic-learning/mission55-local-knowledge-inventory.json',
      'reports/semantic-learning/mission55-new-evidence-discovery.json',
      'reports/semantic-learning/mission55-sanskrit-breakthrough-report.json',
      'reports/semantic-learning/mission55-character-resolution-report.json',
      'reports/semantic-learning/mission55-action-intelligence-report.json',
      'reports/semantic-learning/mission55-semantic-reasoning-report.json',
      'reports/semantic-learning/mission55-telugu-quality-report.json',
      'reports/semantic-learning/mission55-thematic-upgrade-report.json',
      'reports/semantic-learning/mission55-cross-kanda-learning-report.json',
      'reports/semantic-learning/mission55-self-learning-report.json',
      'reports/semantic-learning/mission55-pending-recovery-report.json',
      'reports/semantic-learning/mission55-evidence-gap-report.json',
      'reports/semantic-learning/mission55-benchmark.json',
      'reports/semantic-learning/mission55-before-after-comparison.md',
      'reports/semantic-learning/mission55-final-coverage.json',
      'reports/semantic-learning/mission55-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies Mission 55 final coverage 95.86% (22,327 / 23,291) and dataset integrity', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission55-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(22307);
    expect(cov.newlyRecovered).toBe(20);
    expect(cov.newMatched).toBe(22327);
    expect(cov.remainingPending).toBe(964);
    expect(cov.newCoveragePercent).toBe(95.86);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(21);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(22327);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(17);
    expect(queue.totalQueued).toBeLessThanOrEqual(964);
  });
});
