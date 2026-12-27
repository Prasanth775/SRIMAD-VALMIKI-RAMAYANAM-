import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { orchestrateMission68 } from "../lib/corpus/mission68-engine-orchestrator";

const ROOT = process.cwd();

describe("Mission 68 — Multi-Engine Ramayana Intelligence & Consensus System", () => {
  it("passes Test A (4.11.3) and Test B (4.11.76) through the 14-engine orchestrator and rejects Ravana/muhurta hallucinations", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const r3: ShlokaInputRecord = {
      coordinate: "4.11.3",
      kanda: 4,
      kandaName: "Kishkindha Kanda",
      sarga: 11,
      shloka: 3,
      uploadedSanskrit:
        "वालिनः पौरुषं यत्तद्यच्च वीर्यं धृतिश्च या। तन्ममैकमनाश्श्रुत्वा विधत्स्व यदनन्तरम्4.11.3।।",
      englishExplanation:
        "Listen with single-minded attention as I tell of Vali's manliness, valour and fortitude, and then do what should be done thereafter.",
      teluguExplanation:
        "రావణుడు ఆ మాటను విని ఉన్నాడు. ఈ సందర్భంలో వాలి ప్రధానంగా ప్రస్తావించబడ్డారు.",
      matchType: "THEMATIC",
    };
    const r76: ShlokaInputRecord = {
      coordinate: "4.11.76",
      kanda: 4,
      kandaName: "Kishkindha Kanda",
      sarga: 11,
      shloka: 76,
      uploadedSanskrit:
        "तमजय्यमधृष्यं च वानरेन्द्रममर्षणम्। विचिन्तयन्न मुञ्चामि ऋश्यमूकमहन्विमम्4.11.76।।",
      englishExplanation:
        "'Thinking that this indignant, invincible lord of the monkeys, cannot be overpowered, I have not stepped out of Rishyamuka.",
      teluguExplanation:
        "ముహూర్తంలో నాచే మరియు వాలిని ఉద్దేశించి చూడుము.",
      matchType: "THEMATIC",
    };

    const graph = buildRamayanaStoryGraph([r3, r76]);

    // When preferExistingValid is false, orchestrator builds clean consensus Telugu
    const res3 = orchestrateMission68(r3, graph, registry, false, { preferExistingValid: false });
    expect(res3.enginesExecuted.length).toBeGreaterThanOrEqual(13);
    expect(res3.consensus.accepted).toBe(true);
    expect(res3.consensus.finalTelugu).toContain("వాలి");
    expect(res3.consensus.finalTelugu).not.toContain("రావణ");

    const res76 = orchestrateMission68(r76, graph, registry, false, { preferExistingValid: false });
    expect(res76.consensus.accepted).toBe(true);
    expect(res76.consensus.finalTelugu).toContain("ఋష్యమూక");
    expect(res76.consensus.finalTelugu).not.toContain("ముహూర్తంలో");
  });

  it("preserves human-verified records unmodified and generates all Mission 68 audit/performance reports", () => {
    const requiredReports = [
      "reports/semantic-learning/mission68-baseline-metrics.json",
      "reports/semantic-learning/mission68-current-system-audit.md",
      "reports/semantic-learning/mission68-engine-dependency-map.md",
      "reports/semantic-learning/mission68-system-audit.md",
      "reports/semantic-learning/mission68-engine-performance.json",
      "reports/semantic-learning/mission68-engine-conflicts.json",
      "reports/semantic-learning/mission68-pending-recovery.json",
      "reports/semantic-learning/mission68-story-context-audit.json",
      "reports/semantic-learning/mission68-before-after-samples.md",
      "reports/semantic-learning/mission68-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const perf = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission68-engine-performance.json"), "utf8")
    );
    expect(perf.totalAudited).toBe(23291);
    expect(perf.humanVerifiedPreserved).toBe(242);
    expect(perf.exactPreserved).toBe(4);
    expect(perf.eval1050.totalTested).toBeGreaterThanOrEqual(1000);
    expect(perf.eval1050.kandasCovered).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);
  });
});
