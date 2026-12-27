import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('Mission 49 — Triple Hybrid Multi-Engine Ramayana Telugu Translator', () => {
  it('generates all 11 required Mission 49 reports', () => {
    const required = [
      'reports/semantic-learning/mission49-triple-engine-architecture.md',
      'reports/semantic-learning/mission49-english-engine-report.json',
      'reports/semantic-learning/mission49-sanskrit-engine-report.json',
      'reports/semantic-learning/mission49-narrative-engine-report.json',
      'reports/semantic-learning/mission49-telugu-fusion-report.json',
      'reports/semantic-learning/mission49-recovery-results.json',
      'reports/semantic-learning/mission49-existing-quality-audit.json',
      'reports/semantic-learning/mission49-benchmark.json',
      'reports/semantic-learning/mission49-before-after-comparison.md',
      'reports/semantic-learning/mission49-final-coverage.json',
      'reports/semantic-learning/mission49-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies exact Mission 49 coverage, quality audit, and 2,000-shloka benchmark with 0 false positives', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission49-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(17747);
    expect(cov.oldPending).toBe(5544);
    expect(cov.newlyRecovered).toBe(2112);
    expect(cov.newMatched).toBe(19859);
    expect(cov.remainingPending).toBe(3432);
    expect(cov.newCoveragePercent).toBe(85.26);

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission49-existing-quality-audit.json'), 'utf8')
    );
    expect(audit.auditedThematic).toBe(10675);
    expect(audit.auditedPassed + audit.quarantinedCount).toBe(audit.auditedTotal);

    const bench = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission49-benchmark.json'), 'utf8')
    );
    expect(bench.sampledTotal).toBe(2000);
    expect(bench.mission49.falsePositives).toBe(0);
    expect(bench.mission49.teluguScriptPass).toBe(bench.mission49.sampledRecovered);
    expect(bench.mission49.noEnglishFallbackPass).toBe(bench.mission49.sampledRecovered);
  });

  it('updates te_shloka_authoring.json, sarga shards, and authoring queue while keeping humanVerified false', () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(15);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(19859);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(11);
    expect(queue.totalQueued).toBeLessThanOrEqual(3432);

    const rec = authoring.records['1.1.11'];
    expect(rec).toBeDefined();
    expect(['EXACT', 'THEMATIC']).toContain(rec.matchType);
    expect(rec.provenance.humanVerified).toBe(false);
    expect(rec.authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');
  });
});
