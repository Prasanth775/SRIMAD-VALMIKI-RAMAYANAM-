import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { runMission66FinalValidation } from "../lib/corpus/mission66-final-validation";
import { evaluateInformationDensity } from "../lib/corpus/mission66-information-density";
import { discoverMissingMeanings } from "../lib/corpus/mission66-meaning-gap-engine";
import { auditTeluguSentences } from "../lib/corpus/mission66-sentence-audit";
import { composeNaturalMission66Telugu } from "../lib/corpus/mission66-telugu-naturalness";

const ROOT = process.cwd();

describe("Mission 66 — Ultimate Telugu Meaning Understanding & Completeness Engine", () => {
  it("audits sentences, strips repeated/unsupported sentences, and fills missing meaning gaps cleanly", () => {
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

    const noisyTe =
      "ఈ శ్లోకంలో వాలి గురించిన ప్రస్తావన ఉంది. ఈ శ్లోకంలో వాలి గురించిన ప్రస్తావన ఉంది. రావణుడు అక్కడికి వచ్చాడు.";
    const sentAudit = auditTeluguSentences(rec, noisyTe, registry);
    expect(sentAudit.repeatedCount).toBe(1);
    expect(sentAudit.unsupportedCount).toBe(1);

    const density = evaluateInformationDensity(noisyTe, sentAudit);
    expect(density.distinctMeaningRatio).toBeLessThan(1);

    const gaps = discoverMissingMeanings(rec, noisyTe, graph, registry);
    expect(gaps.missingGapLabels.length).toBeGreaterThan(0);

    const composed = composeNaturalMission66Telugu(sentAudit, gaps);
    expect(composed).toContain("వాలి");
    expect(composed).not.toContain("రావణ");
  });

  it("validates 500+ shlokas across all 7 Kandas and verifies all Mission 66 reports and 242 human-verified records", () => {
    const required = [
      "reports/semantic-learning/mission66-quality-report.json",
      "reports/semantic-learning/mission66-missing-meaning-report.json",
      "reports/semantic-learning/mission66-before-after-samples.md",
      "reports/semantic-learning/mission66-final-report.md",
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const report = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission66-quality-report.json"), "utf8")
    );
    expect(report.totalAudited).toBe(23291);
    expect(report.humanVerifiedPreserved).toBe(242);
    expect(report.validation500.totalEvaluated).toBeGreaterThanOrEqual(500);
    expect(report.validation500.kandasCovered).toEqual([1, 2, 3, 4, 5, 6, 7]);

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
