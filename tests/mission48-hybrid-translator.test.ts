import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('Mission 48 — Next-Generation Multi-Engine Hybrid Telugu Translator', () => {
  it('generates all 10 required Mission 48 deliverables', () => {
    const required = [
      'reports/semantic-learning/mission48-hybrid-architecture.md',
      'reports/semantic-learning/mission48-engine-fusion-report.json',
      'reports/semantic-learning/mission48-incident-reconstruction.json',
      'reports/semantic-learning/mission48-translation-memory-report.json',
      'reports/semantic-learning/mission48-quality-audit.json',
      'reports/semantic-learning/mission48-recovery-results.json',
      'reports/semantic-learning/mission48-benchmark.json',
      'reports/semantic-learning/mission48-before-after-comparison.md',
      'reports/semantic-learning/mission48-final-coverage.json',
      'reports/semantic-learning/mission48-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies exact Mission 48 coverage, quality audit, and 2,000-shloka benchmark with 0 false positives', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission48-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(15018);
    expect(cov.oldPending).toBe(8273);
    expect(cov.newlyRecovered).toBe(2729);
    expect(cov.newMatched).toBe(17747);
    expect(cov.remainingPending).toBe(5544);
    expect(cov.newCoveragePercent).toBe(76.2);

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission48-quality-audit.json'), 'utf8')
    );
    expect(audit.auditedM47Thematic).toBe(2730);
    expect(audit.auditedPassed).toBe(audit.auditedTotal);
    expect(audit.auditedDowngraded).toBe(0);

    const bench = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission48-benchmark.json'), 'utf8')
    );
    expect(bench.sampledTotal).toBe(2000);
    expect(bench.mission48.falsePositives).toBe(0);
    expect(bench.mission48.teluguScriptPass).toBe(bench.mission48.sampledRecovered);
    expect(bench.mission48.noEnglishFallbackPass).toBe(bench.mission48.sampledRecovered);
  });

  it('updates te_shloka_authoring.json, sarga shards, and authoring queue while keeping humanVerified false', () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(14);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(17747);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(10);
    expect(queue.totalQueued).toBeLessThanOrEqual(5544);

    const rec = authoring.records['2.75.26'];
    expect(rec).toBeDefined();
    expect(['EXACT', 'STRONG_PARTIAL']).toContain(rec.matchType);
    expect(rec.provenance.humanVerified).toBe(false);
    expect(rec.authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');
  });
});
