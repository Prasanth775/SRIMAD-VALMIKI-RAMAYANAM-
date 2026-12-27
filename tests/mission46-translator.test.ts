import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('Mission 46 — Context-Aware Telugu Meaning Translator', () => {
  it('generates the Incident Knowledge Graph and all 7 required Mission 46 reports', () => {
    const kgPath = path.join(ROOT, 'data/knowledge-base/mission46-incident-knowledge-graph.json');
    expect(fs.existsSync(kgPath)).toBe(true);
    const kg = JSON.parse(fs.readFileSync(kgPath, 'utf8'));
    expect(kg.pendingEntitiesExtracted.locations).toBe(1411);
    expect(kg.pendingEntitiesExtracted.weapons).toBe(945);
    expect(kg.pendingEntitiesExtracted.pronounResolved).toBe(1445);

    const requiredReports = [
      'reports/semantic-learning/mission46-incident-knowledge-graph-report.md',
      'reports/semantic-learning/mission46-semantic-recovery.json',
      'reports/semantic-learning/mission46-thematic-recovery.json',
      'reports/semantic-learning/mission46-translation-memory-report.json',
      'reports/semantic-learning/mission46-benchmark.json',
      'reports/semantic-learning/mission46-final-coverage.json',
      'reports/semantic-learning/mission46-final-report.md',
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it('matches verified Mission 46 recovery counts and 1,500-record benchmark with 0 false positives', () => {
    const sem = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission46-semantic-recovery.json'), 'utf8')
    );
    expect(sem.count).toBe(5);

    const them = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission46-thematic-recovery.json'), 'utf8')
    );
    expect(them.count).toBe(326);

    const tm = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission46-translation-memory-report.json'), 'utf8')
    );
    expect(tm.semanticPoolSize).toBe(11901);
    expect(tm.sargasWithIncidents).toBe(49);
    expect(tm.pronounsResolved).toBe(1445);

    const bench = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission46-benchmark.json'), 'utf8')
    );
    expect(bench.sampledTotal).toBe(1500);
    expect(bench.teluguScriptPass).toBe(1500);
    expect(bench.noEnglishFallbackPass).toBe(1500);
    expect(bench.falsePositives).toBe(0);

    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission46-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(11904);
    expect(cov.newlyRecovered).toBe(331);
    expect(cov.newMatched).toBe(12235);
    expect(cov.remainingPending).toBe(11056);
    expect(cov.newCoveragePercent).toBe(52.53);
  });

  it('updates te_shloka_authoring.json, sarga shards, and authoring queue while keeping machine recoveries unverified', () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(12);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(12235);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(8);
    expect(queue.totalQueued).toBeLessThanOrEqual(11056);

    const shard1_1 = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_sarga_index/1_1.json'), 'utf8')
    ) as Array<{ coordinate: string; authoringStatus: string; humanVerified?: boolean }>;
    const rec1 = shard1_1.find((r) => r.coordinate === '1.1.12');
    expect(rec1).toBeDefined();
    expect(rec1?.humanVerified).not.toBe(true);
    expect(rec1?.authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');

    const shard2_19 = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_sarga_index/2_19.json'), 'utf8')
    ) as Array<{ coordinate: string; authoringStatus: string; humanVerified?: boolean }>;
    const rec2 = shard2_19.find((r) => r.coordinate === '2.19.13');
    expect(rec2).toBeDefined();
    expect(rec2?.humanVerified).not.toBe(true);
    expect(rec2?.authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');
  });
});
