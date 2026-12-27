import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  runEngine1EnglishSemantic,
  runSystemASanskritDeep,
  runSystemBCharacterCandidateTable,
  runSystemCVerbActionIndex,
} from '../lib/corpus/mission53-intelligence-systems';

const ROOT = process.cwd();

describe('Mission 53 — Self-Learning Hybrid Ramayana Intelligence Engine', () => {
  it('Systems A-C extract Sanskrit participles, collective entities, and descriptive states', () => {
    const e1 = runEngine1EnglishSemantic('The sages were resplendent in the hermitage.');
    const sysA = runSystemASanskritDeep('ऋषयः स्थिताः आश्रमे', e1);
    expect(sysA.participleActions).toContain('stood');
    expect(sysA.collectiveEntities).toContain('Rishis');

    const sysB = runSystemBCharacterCandidateTable(e1, sysA, []);
    expect(sysB.acceptedIdentities).toContain('Rishis');

    const sysC = runSystemCVerbActionIndex(e1, sysA, []);
    expect(sysC.isDescriptiveState).toBe(true);
    expect(sysC.hasGroundedAction).toBe(true);
  });

  it('generates all 15 required Mission 53 deliverables', () => {
    const required = [
      'reports/semantic-learning/mission53-capability-audit.md',
      'reports/semantic-learning/mission53-engine-upgrade-architecture.md',
      'reports/semantic-learning/mission53-sanskrit-intelligence-report.json',
      'reports/semantic-learning/mission53-character-intelligence-report.json',
      'reports/semantic-learning/mission53-verb-action-intelligence-report.json',
      'reports/semantic-learning/mission53-semantic-meaning-report.json',
      'reports/semantic-learning/mission53-evidence-learning-report.json',
      'reports/semantic-learning/mission53-pending-recovery-results.json',
      'reports/semantic-learning/mission53-thematic-quality-audit.json',
      'reports/semantic-learning/mission53-proposed-upgrades.json',
      'reports/semantic-learning/mission53-evidence-gap-report.json',
      'reports/semantic-learning/mission53-benchmark.json',
      'reports/semantic-learning/mission53-before-after-comparison.md',
      'reports/semantic-learning/mission53-final-coverage.json',
      'reports/semantic-learning/mission53-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies Mission 53 coverage 95.73% (22,297 / 23,291) and dataset integrity', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission53-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(22238);
    expect(cov.newlyRecovered).toBe(59);
    expect(cov.newMatched).toBe(22297);
    expect(cov.remainingPending).toBe(994);
    expect(cov.newCoveragePercent).toBe(95.73);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(19);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(22297);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(15);
    expect(queue.totalQueued).toBeLessThanOrEqual(994);
  });
});
