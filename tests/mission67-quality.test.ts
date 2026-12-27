import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { checkMeaningPreservation } from "../lib/corpus/mission67-meaning-preservation";
import { auditRemovedSentences } from "../lib/corpus/mission67-removal-audit";
import { refineTeluguReadability } from "../lib/corpus/mission67-telugu-readability";

const ROOT = process.cwd();

describe("Mission 67 — Deep Meaning Accuracy, Telugu Readability & Final Corpus Refinement", () => {
  it("audits Mission 66 removed sentences, restores correct unrecognized sentences, and rejects genuinely unsupported ones", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const rec: ShlokaInputRecord = {
      coordinate: "1.1.2",
      kanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 2,
      uploadedSanskrit:
        "कोन्वस्मिन्साम्प्रतं लोके गुणवान्कश्च वीर्यवान् । धर्मज्ञश्च कृतज्ञश्च सत्यवाक्यो दृढव्रत:।।1.1.2।।",
      englishExplanation:
        "Who in this world lives today endowed with excellent qualities, prowess, righteousness, gratitude, truthfulness and firmness in his vows?",
      matchType: "THEMATIC",
    };
    const graph = buildRamayanaStoryGraph([rec]);

    const pre66 =
      "వాల్మీకి మహర్షి నారద మహర్షితో తన ప్రశ్నను అడుగుతున్నారు. లోకంలో ప్రస్తుత కాలంలో సద్గుణవంతుడు ఎవరు అని అడుగుతున్నారు. రావణుడు లంకకు వెళ్ళాడు.";
    const post66 = "ఈ శ్లోకంలో పరాక్రమం మరియు ధర్మం గురించి ఉంది.";

    const audited = auditRemovedSentences(rec, pre66, post66, graph, registry);
    const restorable = audited.filter((a) => a.restorable);
    const unsupported = audited.filter((a) => a.category === "GENUINELY_UNSUPPORTED");

    expect(restorable.length).toBeGreaterThanOrEqual(1);
    expect(unsupported.length).toBe(1);
    expect(unsupported[0].sentence).toContain("రావణుడు");

    const preservation = checkMeaningPreservation(rec, post66, graph, registry);
    const refined = refineTeluguReadability(
      post66,
      restorable.map((r) => r.sentence),
      preservation.recommendedAdditions
    );
    expect(refined).toContain("ప్రశ్నను అడుగుతున్నారు");
    expect(refined).not.toContain("రావణుడు");
  });

  it("verifies Mission 67 reports, 750+ diverse samples, 4.11.3/4.11.76, 242 human-verified records, and 23,291 total count", () => {
    const required = [
      "reports/semantic-learning/mission67-quality-report.json",
      "reports/semantic-learning/mission67-restoration-report.json",
      "reports/semantic-learning/mission67-before-after-samples.md",
      "reports/semantic-learning/mission67-final-report.md",
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const report = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission67-quality-report.json"), "utf8")
    );
    expect(report.totalAudited).toBe(23291);
    expect(report.humanVerifiedPreserved).toBe(242);
    expect(report.exactPreserved).toBe(4);
    expect(report.correctSentencesRestored).toBeGreaterThan(0);
    expect(report.validation750.totalTested).toBeGreaterThanOrEqual(750);
    expect(report.validation750.kandasCovered).toEqual([1, 2, 3, 4, 5, 6, 7]);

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
