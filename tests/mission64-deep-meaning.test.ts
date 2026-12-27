import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { processSingleShlokaMission64 } from "../lib/corpus/mission64-deep-meaning-engine";
import { validateMission64Quality } from "../lib/corpus/mission64-quality-validator";

const ROOT = process.cwd();

describe("Mission 64 — Deep Telugu Meaning Expansion & Story-Aware Explanation Engine", () => {
  it("handles 4.11.3 and 4.11.76 regression cases cleanly without Ravana or muhurta hallucinations", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    const r3 = authoring.records["4.11.3"];
    const r76 = authoring.records["4.11.76"];

    expect(r3.teluguExplanation).toMatch(/వాలి|వాలీ/);
    expect(r3.teluguExplanation).not.toContain("రావణ");
    expect(r76.teluguExplanation).toMatch(/ఋష్యమూక|ఋషముక/);
    expect(r76.teluguExplanation).not.toContain("ముహూర్తంలో");

    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const graph = buildRamayanaStoryGraph([r3, r76] as ShlokaInputRecord[]);

    const g3 = validateMission64Quality(r3, r3.teluguExplanation, graph, registry);
    const g76 = validateMission64Quality(r76, r76.teluguExplanation, graph, registry);
    expect(g3.passed).toBe(true);
    expect(g76.passed).toBe(true);
  });

  it("validates 100+ diverse shlokas across all 7 Kandas through the Mission 64 Quality Gate", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const sampleRecords: ShlokaInputRecord[] = [];
    for (let k = 1; k <= 7; k++) {
      let count = 0;
      for (const r of Object.values(authoring.records) as any[]) {
        if (r.kanda === k && r.matchType !== "PENDING" && r.teluguExplanation) {
          sampleRecords.push(r);
          count++;
          if (count >= 16) break;
        }
      }
    }
    expect(sampleRecords.length).toBe(112);

    const graph = buildRamayanaStoryGraph(sampleRecords);
    let passedCount = 0;
    for (const rec of sampleRecords) {
      const gate = validateMission64Quality(rec, rec.teluguExplanation || "", graph, registry);
      if (gate.passed) passedCount++;
    }
    expect(passedCount).toBeGreaterThanOrEqual(95);
  });

  it("generates all required Mission 64 reports and preserves 242 human-verified records and 23,291 corpus count", () => {
    const required = [
      "reports/semantic-learning/mission64-deep-quality-audit.json",
      "reports/semantic-learning/mission64-before-after-report.md",
      "reports/semantic-learning/mission64-sample-explanations.md",
      "reports/semantic-learning/mission64-final-report.md",
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission64-deep-quality-audit.json"), "utf8")
    );
    expect(audit.totalAudited).toBe(23291);
    expect(audit.humanVerifiedPreserved).toBe(242);
    expect(audit.samples.length).toBeGreaterThanOrEqual(100);
    expect(audit.genuinelyImproved).toBeGreaterThan(1000);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);
  });
});
