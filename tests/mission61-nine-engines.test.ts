import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  buildUnifiedKnowledgeRegistry,
  runNineEngine1ExactAlignment,
  runNineEngine2MultiPhraseTM,
  runNineEngine3SanskritLexicon,
  runNineEngine4PropositionExtraction,
  runNineEngine5EntityRelationship,
  runNineEngine6DhatuMorphology,
  runNineEngine7ContextualThematic,
  runNineEngine8TeluguNaturalness,
  runNineEngine9Validation,
  type NineEngineContext,
} from '../lib/corpus/mission61-nine-engines';
import { analyzeEnglishLayer1 } from '../lib/corpus/mission56-universal-engine';

const ROOT = process.cwd();

describe('Mission 61 — Nine-Increment Offline Telugu Meaning Completion Engine', () => {
  it('tests all 9 incremental engines cleanly', () => {
    const reg = buildUnifiedKnowledgeRegistry(ROOT);
    const l1 = analyzeEnglishLayer1('Sri Rama spoke gentle words to Bharata.');
    const ctx: NineEngineContext = {
      registry: reg,
      exactEnMap: new Map([[l1.paraphraseKey, { coordinate: '2.1.1', te: 'శ్రీరాముడు భరతునితో చాలా మృదువైన మరియు ధర్మబద్ధమైన మాటలు పలికాడు.', l1 }]]),
      propPool: [{ coordinate: '2.1.1', propKey: l1.paraphraseKey, tokens: l1.contentTokens, te: 'శ్రీరాముడు భరతునితో మాట్లాడాడు.', characters: ['Rama', 'Bharata'], hasNegation: false }],
      tokenToProp: new Map(l1.contentTokens.map((t) => [t, [0]])),
    };

    expect(runNineEngine1ExactAlignment('శ్రీరాముడు మాట్లాడాడు.', l1.paraphraseKey, false, ctx)).toBeTruthy();
    expect(runNineEngine2MultiPhraseTM('వేరే వాక్యం.', ['Sri Rama spoke gentle words to Bharata.'], ctx).length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(runNineEngine3SanskritLexicon('కొంత అర్థం.', 'सः च न', ctx))).toBe(true);
    expect(runNineEngine4PropositionExtraction('శ్రీరాముడు వెళ్ళలేదు.', 'Rama did not go because of duty.').length).toBeGreaterThanOrEqual(1);
    expect(runNineEngine5EntityRelationship('అక్కడ వెళ్ళారు.', 'रामः अयोध्याम्', 'Rama went to Ayodhya with his brother.', ctx).length).toBeGreaterThanOrEqual(1);
    expect(runNineEngine6DhatuMorphology('వివరణ.', 'ददर्श', 'He saw the forest.', ctx).length).toBeGreaterThanOrEqual(1);
    expect(runNineEngine7ContextualThematic('వివరణ.', 'Rama went into exile in the forest.').length).toBe(1);

    const polished = runNineEngine8TeluguNaturalness(['శ్రీరాముడు అడవికి వెళ్ళాడు.', 'శ్రీరాముడు అడవికి వెళ్ళాడు.', 'సీతాదేవి వెంట వెళ్ళింది.']);
    expect(polished).toBe('శ్రీరాముడు అడవికి వెళ్ళాడు. సీతాదేవి వెంట వెళ్ళింది.');

    const val = runNineEngine9Validation(polished, 'Rama went to the forest and Sita accompanied him.');
    expect(val.valid).toBe(true);
    expect(val.scores.overall).toBeGreaterThan(0.7);
  });

  it('generates all 7 required Mission 61 reports and validates final word-count & dataset integrity', () => {
    const required = [
      'reports/semantic-learning/mission61-nine-engine-final-report.md',
      'reports/semantic-learning/mission61-before-after-comparison.md',
      'reports/semantic-learning/mission61-nine-engine-quality-audit.json',
      'reports/semantic-learning/mission61-short-meaning-recovery.json',
      'reports/semantic-learning/mission61-unresolved-records.json',
      'reports/semantic-learning/mission61-coordinate-level-changes.json',
      'reports/semantic-learning/mission61-final-validation.md',
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission61-nine-engine-quality-audit.json'), 'utf8')
    );
    expect(audit.totalRecords).toBe(23291);
    expect(audit.missing).toBe(0);
    expect(audit.above60).toBe(0);
    expect(audit.range40_60).toBe(9339);
    expect(audit.below20).toBe(3106);
    expect(audit.humanVerifiedPreserved).toBe(242);
    expect(audit.teluguValidCount).toBe(23291);
    expect(audit.noEnglishFallbackCount).toBe(23291);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(27);
    expect(authoring.totalRecords + (authoring.summary?.byMatchType?.PENDING || 0)).toBe(23291);
  });
});
