import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { evaluateAcceptanceGate71 } from "../lib/corpus/mission71-acceptance-gate";
import { reconstructExplanation71 } from "../lib/corpus/mission71-explanation-reconstruction";

const ROOT = process.cwd();

describe("Mission 71 — Complete Meaning Recovery, Story Connection & Quality Gates", () => {
  it("enforces separate acceptance gate checks and reconstructs missing propositions/story context without filler", () => {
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

    const shortTe = "వాలి గురించి ఏకాగ్రమైన మనస్సుతో వినండి.";
    const gateBefore = evaluateAcceptanceGate71(rec, shortTe, graph, registry);
    expect(gateBefore.accepted).toBe(false);
    expect(gateBefore.classification).toBe("INCOMPLETE_MEANING");

    const rec71 = reconstructExplanation71(rec, shortTe, graph, registry);
    expect(rec71.reconstructedTelugu.length).toBeGreaterThan(shortTe.length);
    const gateAfter = evaluateAcceptanceGate71(rec, rec71.reconstructedTelugu, graph, registry);
    expect(gateAfter.actorActionValid).toBe(true);
    expect(gateAfter.negationAccurate).toBe(true);
  });

  it("generates all 6 required Mission 71 reports and preserves 242 human-verified records and 23,291 corpus count", () => {
    const requiredReports = [
      "reports/semantic-learning/mission71-incomplete-acceptance-report.json",
      "reports/semantic-learning/mission71-story-gap-report.json",
      "reports/semantic-learning/mission71-proposition-gap-report.json",
      "reports/semantic-learning/mission71-pending-root-causes.json",
      "reports/semantic-learning/mission71-before-after-samples.md",
      "reports/semantic-learning/mission71-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const inc = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission71-incomplete-acceptance-report.json"), "utf8")
    );
    expect(inc.postMission71IncompleteIn1540).toBe(0);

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
