import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  analyzeSanskritDeep56,
  buildUnifiedKnowledgeRegistry,
  detectNeighbourLeakage,
} from '../lib/corpus/mission56-universal-engine';

const ROOT = process.cwd();

describe('Mission 56 — Deep Understanding & Universal Ramayana Intelligence Engine', () => {
  it('loads all 4 local knowledge bases into UnifiedKnowledgeRegistry and matches Dhatus & Sanskrit-Telugu stems', () => {
    const reg = buildUnifiedKnowledgeRegistry(ROOT);
    expect(reg.resourceAudit.m35Entries).toBe(285);
    expect(reg.resourceAudit.m38Entries).toBe(285);
    expect(reg.resourceAudit.sanskritLexiconEntries).toBe(637);
    expect(reg.resourceAudit.dhatuFamilies).toBe(58);

    const deep = analyzeSanskritDeep56('सः ददर्श न', reg);
    expect(deep.dhatusFound).toContain('दृश्');
    expect(deep.hasNegation).toBe(true);
    expect(deep.skTeMatched.length).toBeGreaterThanOrEqual(1);
  });

  it('detectNeighbourLeakage flags negation mismatch on SEMANTIC candidates', () => {
    const leak = detectNeighbourLeakage('Rama did not go to the city.', 'Rama went to the city.', 'SEMANTIC');
    expect(leak.hasLeakage).toBe(true);
  });

  it('generates all 17 required Mission 56 deliverables and updates coverage to 95.88%', () => {
    const required = [
      'reports/semantic-learning/mission56-root-cause-analysis.md',
      'reports/semantic-learning/mission56-unified-knowledge-registry.json',
      'reports/semantic-learning/mission56-resource-load-audit.json',
      'reports/semantic-learning/mission56-sanskrit-understanding-report.json',
      'reports/semantic-learning/mission56-grammar-analysis-report.json',
      'reports/semantic-learning/mission56-character-graph-report.json',
      'reports/semantic-learning/mission56-event-understanding-report.json',
      'reports/semantic-learning/mission56-context-validation-report.json',
      'reports/semantic-learning/mission56-semantic-alignment-report.json',
      'reports/semantic-learning/mission56-telugu-intelligence-report.json',
      'reports/semantic-learning/mission56-pending-recovery-report.json',
      'reports/semantic-learning/mission56-full-corpus-quality-report.json',
      'reports/semantic-learning/mission56-self-learning-report.json',
      'reports/semantic-learning/mission56-benchmark.json',
      'reports/semantic-learning/mission56-before-after-comparison.md',
      'reports/semantic-learning/mission56-final-coverage.json',
      'reports/semantic-learning/mission56-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission56-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(22327);
    expect(cov.newlyRecovered).toBe(4);
    expect(cov.newMatched).toBe(22331);
    expect(cov.remainingPending).toBe(960);
    expect(cov.newCoveragePercent).toBe(95.88);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(22);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(22331);

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(18);
    expect(queue.totalQueued).toBeLessThanOrEqual(960);
  });
});
