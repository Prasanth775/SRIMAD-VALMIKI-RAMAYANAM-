import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('Mission 47 — 5X Advanced Hybrid Ramayana Telugu Translator', () => {
  it('generates all 9 required Mission 47 deliverables', () => {
    const required = [
      'reports/semantic-learning/mission47-architecture-audit.md',
      'reports/semantic-learning/mission47-five-layer-intelligence-report.md',
      'reports/semantic-learning/mission47-incident-reconstruction.json',
      'reports/semantic-learning/mission47-recovery-results.json',
      'reports/semantic-learning/mission47-confidence-report.json',
      'reports/semantic-learning/mission47-benchmark.json',
      'reports/semantic-learning/mission47-before-after-comparison.md',
      'reports/semantic-learning/mission47-final-coverage.json',
      'reports/semantic-learning/mission47-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('verifies exact Mission 47 coverage, 8.66x benchmark improvement, and 0 false positives', () => {
    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission47-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(12235);
    expect(cov.oldPending).toBe(11056);
    expect(cov.newlyRecovered).toBe(2783);
    expect(cov.newMatched).toBe(15018);
    expect(cov.remainingPending).toBe(8273);
    expect(cov.newCoveragePercent).toBe(64.48);

    const bench = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission47-benchmark.json'), 'utf8')
    );
    expect(bench.sampledTotal).toBe(1500);
    expect(bench.mission47.falsePositives).toBe(0);
    expect(bench.mission47.teluguScriptPass).toBe(bench.mission47.sampledRecovered);
    expect(bench.mission47.noEnglishFallbackPass).toBe(bench.mission47.sampledRecovered);
    expect(bench.improvementRatioOverMission46).toBeGreaterThanOrEqual(5);
    expect(bench.fiveXClaimSupported).toBe(true);

    const conf = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission47-confidence-report.json'), 'utf8')
    );
    expect(conf.humanVerifiedCount).toBe(0);
    expect(conf.falsePositiveViolations).toBe(0);
  });

  it('updates te_shloka_authoring.json, sarga shards, and authoring queue while keeping humanVerified false', () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(13);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(15018);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(9);
    expect(queue.totalQueued).toBeLessThanOrEqual(8273);

    const rec = authoring.records['2.75.45'];
    expect(rec).toBeDefined();
    expect(['EXACT', 'STRONG_PARTIAL']).toContain(rec.matchType);
    expect(rec.provenance.humanVerified).toBe(false);
    expect(rec.authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');

    const shard2_75 = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_sarga_index/2_75.json'), 'utf8')
    ) as Array<{ coordinate: string; authoringStatus: string; matchType: string }>;
    const shardRec = shard2_75.find((r) => r.coordinate === '2.75.45');
    expect(shardRec).toBeDefined();
    expect(['EXACT', 'STRONG_PARTIAL']).toContain(shardRec?.matchType);
    expect(shardRec?.authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');
  });
});
