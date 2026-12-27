import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  analyzeEnglishLayer1,
  runEngine1EnglishSemantic,
  runEngine2SanskritGrammar,
  runEngine3Narrative,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
} from '../lib/corpus/mission50-eight-engines';

const ROOT = process.cwd();

describe('Mission 50 — Eight Specialized Engines & Integration', () => {
  it('Engine 1 extracts propositions, characters, negation, and cause-effect', () => {
    const e1 = runEngine1EnglishSemantic('Because Rama did not accept the kingdom, he went to the forest.');
    expect(e1.characters).toContain('Rama');
    expect(e1.hasNegation).toBe(true);
    expect(e1.causeEffect).toBe(true);
    expect(e1.propositions.length).toBeGreaterThanOrEqual(1);
  });

  it('Engine 2 extracts Sanskrit tokens, Vibhakti clues, and negation without inventing parses', () => {
    const vocab = new Map<string, string>([['रामः', 'శ్రీరాముడు']]);
    const e2 = runEngine2SanskritGrammar('रामः न वनम् गच्छति', 'रामः न वनम् गच्छति', vocab);
    expect(e2.characters).toContain('Rama');
    expect(e2.hasNegation).toBe(true);
    expect(e2.lexiconHits).toBe(1);
  });

  it('Engine 3 resolves Sarga-scoped pronouns and narrative context', () => {
    const e1 = runEngine1EnglishSemantic('He entered the forest with great courage.');
    const e3 = runEngine3Narrative(2, 10, 5, e1, 'Rama', 'Sita');
    expect(e3.resolvedCharacters).toContain('Rama');
    expect(e3.pronounResolvedCount).toBe(1);
  });

  it('Engine 4 retrieves exact normalized English matches from Translation Memory', () => {
    const e1 = runEngine1EnglishSemantic('Sri Rama spoke gentle words to Bharata.');
    const l1 = analyzeEnglishLayer1('Sri Rama spoke gentle words to Bharata.');
    const exactMap = new Map([[l1.paraphraseKey, { coordinate: '2.1.1', te: 'శ్రీరాముడు భరతునితో మృదువైన మాటలు మాట్లాడెను.', matchType: 'EXACT', verified: true, l1 }]]);
    const hit = runEngine4TranslationMemory(e1, exactMap, [], new Map());
    expect(hit).not.toBeNull();
    expect(hit?.matchCategory).toBe('EXACT');
  });

  it('Engine 5 reconstructs multi-shloka Sarga context as THEMATIC', () => {
    const e1 = runEngine1EnglishSemantic('Rama spoke to Lakshmana in the forest.');
    const e3 = runEngine3Narrative(3, 1, 2, e1, 'Rama', 'Sita');
    const neighborL1 = analyzeEnglishLayer1('Rama and Lakshmana walked in the forest.');
    const hit = runEngine5MultiShlokaContext(
      3,
      1,
      2,
      e1,
      e3,
      [{ shloka: 1, rec: { coordinate: '3.1.1', teluguMeaning: 'శ్రీరాముడు మరియు లక్ష్మణుడు అడవిలో నడిచారు.' }, l1: neighborL1 }],
      []
    );
    expect(hit).not.toBeNull();
    expect(hit?.matchCategory).toBe('THEMATIC');
  });

  it('Engine 6 rejects untranslated English phrases and polishes valid Telugu', () => {
    const bad = runEngine6TeluguComposition('శ్రీరాముడు forest వెళ్ళారు.', 'Rama went to the forest.', 'SEMANTIC', false);
    expect(bad.hasUntranslatedEnglish).toBe(true);
    expect(bad.passesQuality).toBe(false);

    const good = runEngine6TeluguComposition('శ్రీరాముడు అడవికి వెళ్ళారు', 'Rama went to the forest.', 'SEMANTIC', true);
    expect(good.passesQuality).toBe(true);
    expect(good.polishedTelugu.endsWith('.')).toBe(true);
  });

  it('Engine 7 & Engine 8 enforce contradiction rejection and provenance tracking', () => {
    const e1 = runEngine1EnglishSemantic('Bharata spoke to Shatrughna.');
    const e2 = runEngine2SanskritGrammar('भरतः शत्रुघ्नम् उवाच', 'भरतः शत्रुघ्नम् उवाच', new Map());
    const e3 = runEngine3Narrative(2, 1, 1, e1, 'Bharata', 'Kaikeyi');
    const badCandL1 = analyzeEnglishLayer1('Vali spoke to Tara.');
    const e6 = runEngine6TeluguComposition('వాలి తారతో మాట్లాడెను.', 'Bharata spoke to Shatrughna.', 'SEMANTIC', false);
    const val = runEngine7CrossValidation(e1, e2, e3, badCandL1, 'SEMANTIC', e6);
    expect(val.valid).toBe(false);
    expect(val.rejectionReason).toBe('Primary character conflict');

    const fused = runEngine8AdaptiveFusion([
      {
        engineId: 'ENGINE_4_TM',
        provenanceDataset: 'TM:6.1.1',
        matchCategory: 'SEMANTIC',
        teluguMeaning: e6.polishedTelugu,
        sourceCoordinates: ['6.1.1'],
        englishSim: 0.8,
        propCov: 0.9,
        sourceVerified: false,
        validation: val,
        e6,
        reason: 'conflict test',
      },
    ]);
    expect(fused.accepted).toBe(false);
    expect(fused.matchCategory).toBe('PENDING');
  });

  it('verifies all 17 Mission 50 deliverables, coverage 91.87%, and dataset integrity', () => {
    const required = [
      'reports/semantic-learning/mission50-eight-engine-architecture.md',
      'reports/semantic-learning/mission50-engine1-english-report.json',
      'reports/semantic-learning/mission50-engine2-sanskrit-report.json',
      'reports/semantic-learning/mission50-engine3-narrative-report.json',
      'reports/semantic-learning/mission50-engine4-translation-memory-report.json',
      'reports/semantic-learning/mission50-engine5-context-report.json',
      'reports/semantic-learning/mission50-engine6-telugu-quality-report.json',
      'reports/semantic-learning/mission50-engine7-validation-report.json',
      'reports/semantic-learning/mission50-engine8-fusion-report.json',
      'reports/semantic-learning/mission50-pending-recovery-results.json',
      'reports/semantic-learning/mission50-existing-quality-audit.json',
      'reports/semantic-learning/mission50-proposed-improvements.json',
      'reports/semantic-learning/mission50-quarantine-report.json',
      'reports/semantic-learning/mission50-benchmark.json',
      'reports/semantic-learning/mission50-before-after-comparison.md',
      'reports/semantic-learning/mission50-final-coverage.json',
      'reports/semantic-learning/mission50-final-report.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const cov = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission50-final-coverage.json'), 'utf8')
    );
    expect(cov.oldMatched).toBe(19859);
    expect(cov.newlyRecovered).toBe(1538);
    expect(cov.newMatched).toBe(21397);
    expect(cov.remainingPending).toBe(1894);
    expect(cov.newCoveragePercent).toBe(91.87);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(16);
    expect(authoring.totalRecords).toBeGreaterThanOrEqual(21397);
    expect(authoring.records['1.1.90'].provenance.humanVerified).toBe(false);
    expect(authoring.records['1.1.90'].authoringStatus).toBe('MACHINE_ASSISTED_REVIEW_REQUIRED');

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(12);
    expect(queue.totalQueued).toBeLessThanOrEqual(1894);
  });
});
