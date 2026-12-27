import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('Mission 51 — Ultimate Ramayana Telugu Meaning Completion Engine', () => {
  it('generates all required Mission 51 reports and all 12 engine reports', () => {
    const required = [
      'reports/semantic-learning/mission51-ultimate-engine-architecture.md',
      'reports/semantic-learning/mission51-pending-recovery-results.json',
      'reports/semantic-learning/mission51-existing-quality-audit.json',
      'reports/semantic-learning/mission51-proposed-upgrades.json',
      'reports/semantic-learning/mission51-quarantine-report.json',
      'reports/semantic-learning/mission51-evidence-gap-report.json',
      'reports/semantic-learning/mission51-benchmark.json',
      'reports/semantic-learning/mission51-before-after-comparison.md',
      'reports/semantic-learning/mission51-final-coverage.json',
      'reports/semantic-learning/mission51-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    for (let i = 1; i <= 12; i++) {
      const engPath = path.join(ROOT, `reports/semantic-learning/mission51-all-engine-reports/engine-${i}.json`);
      expect(fs.existsSync(engPath)).toBe(true);
    }
  });

  it('verifies Mission 51 coverage 94.32%, separate grounding metrics, and honest pending gap counts', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission51-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(21397);
    expect(cov.newlyRecovered).toBe(572);
    expect(cov.newMatched).toBe(21969);
    expect(cov.remainingPending).toBe(1322);
    expect(cov.newCoveragePercent).toBe(94.32);
    expect(cov.separateMetrics.meaningAvailable).toBe(21969);
    expect(cov.separateMetrics.meaningFullyGrounded).toBe(174);
    expect(cov.separateMetrics.meaningPartiallyGrounded).toBe(6924);
    expect(cov.separateMetrics.thematicContextOnly).toBe(14871);
    expect(cov.separateMetrics.pending).toBe(1322);

    const gaps = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission51-evidence-gap-report.json'), 'utf8')
    );
    expect(gaps.totalRemainingPending).toBe(1322);

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission51-existing-quality-audit.json'), 'utf8')
    );
    expect(audit.auditTotal).toBe(21397);
    expect(audit.auditPassed + audit.quarantinedCount).toBe(21397);
  });

  it('updates te_shloka_authoring.json, sarga shards, and authoring queue with schemaVersion 17 & 13', () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(17);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(21969);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(13);
    expect(queue.totalQueued).toBeLessThanOrEqual(1322);
  });
});
