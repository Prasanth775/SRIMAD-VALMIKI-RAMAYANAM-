import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  runEngine1EnglishSemantic,
  runPipelineASanskrit36,
  runPipelineBNarrative36,
} from '../lib/corpus/mission52-triple-layer-36-engines';

const ROOT = process.cwd();

describe('Mission 52 — Triple-Layer 36-Engine System', () => {
  it('Pipeline A & Pipeline B corroborate Sanskrit names, verbs, and English role aliases', () => {
    const e1 = runEngine1EnglishSemantic('The king of Kosala wept in the palace.');
    const pipeA = runPipelineASanskrit36('दशरथः नृपः रुरोद', 'दशरथः नृपः रुरोद', new Map());
    expect(pipeA.sanskritNames).toContain('Dasharatha');
    expect(pipeA.sanskritVerbs).toContain('wept');

    const pipeB = runPipelineBNarrative36(2, 10, 1, e1, pipeA, undefined, undefined);
    expect(pipeB.corroboratedCharacters).toContain('Dasharatha');
    expect(pipeB.corroboratedActions).toContain('wept');
  });

  it('generates all 15 required Mission 52 deliverables', () => {
    const required = [
      'reports/semantic-learning/mission52-triple-layer-36-engine-architecture.md',
      'reports/semantic-learning/mission52-layer1-sanskrit-report.json',
      'reports/semantic-learning/mission52-layer2-narrative-report.json',
      'reports/semantic-learning/mission52-layer3-telugu-report.json',
      'reports/semantic-learning/mission52-character-recovery-report.json',
      'reports/semantic-learning/mission52-verb-action-recovery-report.json',
      'reports/semantic-learning/mission52-pending-recovery-results.json',
      'reports/semantic-learning/mission52-existing-quality-audit.json',
      'reports/semantic-learning/mission52-proposed-upgrades.json',
      'reports/semantic-learning/mission52-evidence-gap-report.json',
      'reports/semantic-learning/mission52-quarantine-report.json',
      'reports/semantic-learning/mission52-benchmark.json',
      'reports/semantic-learning/mission52-before-after-comparison.md',
      'reports/semantic-learning/mission52-final-coverage.json',
      'reports/semantic-learning/mission52-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies Mission 52 coverage 95.48% (22,238 / 23,291) and dataset integrity', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission52-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(21969);
    expect(cov.newlyRecovered).toBe(269);
    expect(cov.newMatched).toBe(22238);
    expect(cov.remainingPending).toBe(1053);
    expect(cov.newCoveragePercent).toBe(95.48);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(18);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(22238);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(14);
    expect(queue.totalQueued).toBeLessThanOrEqual(1053);
  });
});
