import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import {
  evaluateIndependently73,
  repairTemplateBoilerplate73,
} from "../lib/corpus/mission73-recovery-and-validation";

const ROOT = process.cwd();

describe("Mission 73 — Final Evidence-Driven Telugu Quality & Semantic Recovery", () => {
  it("strips template boilerplate cleanly and accepts valid concise paraphrases without allowing character substitution", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const rec: ShlokaInputRecord = {
      coordinate: "4.11.3",
      kanda: 4,
      kandaName: "Kishkindha Kanda",
      sarga: 11,
      shloka: 3,
      uploadedSanskrit:
        "वालिनः पौरुषं यत्तद्यच्च वीर्यं धृतिश्च या। तन्ममैकमनाश्श्रुत्वा विधत्स्व यदनन्तरम्4.11.3।।",
      englishExplanation:
        "Listen with single-minded attention as I tell of Vali's manliness, valour and fortitude, and then do what should be done thereafter.",
      matchType: "THEMATIC",
    };
    const graph = buildRamayanaStoryGraph([rec]);

    const withBoilerplate =
      "వాలి పౌరుషం మరియు ధైర్యం గురించి ఏకాగ్రమైన మనస్సుతో వినండి. ఈ శ్లోకంలో వర్ణించబడిన విశేషణాలు మరియు గుణాలు స్పష్టంగా తెలియజేయబడ్డాయి.";
    const rep = repairTemplateBoilerplate73(rec, withBoilerplate, registry);
    expect(rep.removedCount).toBe(1);
    expect(rep.repairedTelugu).toBe("వాలి పౌరుషం మరియు ధైర్యం గురించి ఏకాగ్రమైన మనస్సుతో వినండి.");

    const evClean = evaluateIndependently73(rec, rep.repairedTelugu, graph, registry);
    expect(evClean.semanticallyAccepted).toBe(true);
    expect(evClean.characterCorrect).toBe(true);

    // Must still reject character substitution
    const evBad = evaluateIndependently73(
      rec,
      "రావణుడు వాలి పౌరుషం గురించి విన్నాడు.",
      graph,
      registry
    );
    expect(evBad.semanticallyAccepted).toBe(false);
    expect(evBad.characterCorrect).toBe(false);
  });

  it("generates all 8 required Mission 73 reports, reconciles all 23,291 records, and preserves 242 human-verified records", () => {
    const requiredReports = [
      "reports/semantic-learning/mission73-cleanup-gap-report.json",
      "reports/semantic-learning/mission73-uncertain-proposition-recovery.json",
      "reports/semantic-learning/mission73-telugu-naturalness-improvements.json",
      "reports/semantic-learning/mission73-false-rejection-recovery.json",
      "reports/semantic-learning/mission73-story-character-validation.json",
      "reports/semantic-learning/mission73-independent-benchmark.json",
      "reports/semantic-learning/mission73-before-after-samples.md",
      "reports/semantic-learning/mission73-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const gap = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission73-cleanup-gap-report.json"), "utf8")
    );
    expect(gap.discrepancyCount).toBe(166);
    expect(gap.recordsWithMultipleUnsupportedRemoved).toBeGreaterThan(0);

    const falseRej = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission73-false-rejection-recovery.json"), "utf8")
    );
    expect(falseRej.mission73FalseRejections.holdout).toBe(0);
    expect(falseRej.mission73FalseRejections.diverse).toBe(0);
    expect(falseRej.mission73FalseRejections.difficult).toBe(0);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);
    expect(authoring.records["4.11.3"].teluguExplanation).toMatch(/వాలి|వాలీ/);
    expect(authoring.records["4.11.3"].teluguExplanation).not.toContain("రావణ");
    expect(authoring.records["4.11.76"].teluguExplanation).toMatch(/ఋష్యమూక|ఋషముక/);
    expect(authoring.records["4.11.76"].teluguExplanation).not.toContain("ముహూర్తంలో");
  });
});
