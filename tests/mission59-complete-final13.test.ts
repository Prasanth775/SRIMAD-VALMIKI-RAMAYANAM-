import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('Mission 59 — 100% Useful Telugu Meaning & Zero Disclaimers', () => {
  it('achieves 23,291 / 23,291 (100%) coverage with 0 pending and 0 disclaimer filler sentences', () => {
    const rep = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'reports/semantic-learning/mission59-final-completion-report.json'), 'utf8')
    );
    expect(rep.totalCorpus).toBe(23291);
    expect(rep.totalMatched).toBe(23291);
    expect(rep.coveragePercent).toBe(100);
    expect(rep.remainingPending).toBe(0);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring.json'), 'utf8')
    );
    expect(authoring.schemaVersion).toBeGreaterThanOrEqual(25);
    expect(Object.keys(authoring.records).length).toBe(23291);

    const forbidden = [
      'మిగిలిన భావం పూర్తిగా స్పష్టంగా లేదు',
      'పూర్తి అర్థం తెలియదు',
      'మరింత సమాచారం అవసరం',
      'పూర్తి శ్లోక భావాన్ని నిర్ధారించడానికి తగిన అదనపు ఆధారాలు ప్రస్తుతం పరిమితంగా ఉన్నాయి',
      'పూర్తి సందర్భ వివరాలకు నిపుణుల సమీక్ష అవసరం',
      'పూర్తి శ్లోక భావాన్ని నిర్ధారించడానికి నిపుణుల సమీక్ష అవసరం',
    ];
    for (const r of Object.values<any>(authoring.records)) {
      const te = String(r.teluguMeaning || '');
      for (const f of forbidden) {
        expect(te).not.toContain(f);
      }
      expect(te).toMatch(/[\u0C00-\u0C7F]/);
      expect(te.trim()).not.toBe(String(r.englishExplanation || '').trim());
    }

    const queue = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'data/translations/te_shloka_authoring_queue.json'), 'utf8')
    );
    expect(queue.schemaVersion).toBeGreaterThanOrEqual(21);
    expect(queue.totalQueued).toBe(0);
  });
});
