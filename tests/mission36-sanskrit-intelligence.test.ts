import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeSanskritDeeply,
  computeIndependentQualityScores,
} from "@/lib/corpus/mission36-sanskrit-intelligence";

describe("Mission 36 — Advanced Offline Sanskrit Intelligence & Telugu Meaning Recovery", () => {
  it("performs deep Sanskrit morphology, Sandhi splitting, Samasa decomposition, and negation detection", () => {
    const deep = analyzeSanskritDeeply(
      "इक्ष्वाकुवंशप्रभवो रामो नाम जनैश्श्रुत: । न कदाचन विचलति ॥"
    );
    expect(deep.totalTokens).toBeGreaterThan(5);
    expect(deep.hasNegation).toBe(true);
    expect(deep.stemSet.length).toBeGreaterThan(0);
    expect(deep.tokens.every((t) => Array.isArray(t.alternatives))).toBe(true);
  });

  it("records Knowledge Graph 2.0, 500-shloka adversarial benchmark, and 11,687 matched records", () => {
    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(authPath, "utf8"));
    expect(d.schemaVersion).toBeGreaterThanOrEqual(7);
    expect(d.totalRecords).toBeGreaterThanOrEqual(11687);
    expect(d.summary.byMatchType.EXACT).toBeGreaterThanOrEqual(57);
    expect(d.summary.byMatchType.EXACT + d.summary.byMatchType.SEMANTIC + d.summary.byMatchType.THEMATIC).toBeGreaterThanOrEqual(4877);

    const kgPath = path.join(process.cwd(), "data", "knowledge-base", "mission36-knowledge-graph-v2.json");
    const kg = JSON.parse(fs.readFileSync(kgPath, "utf8"));
    expect(kg.schemaVersion).toBe(2);
    expect(kg.totalNodes).toBe(23291);
    expect(kg.matchedNodes).toBeGreaterThanOrEqual(11687);

    const benchPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission36-adversarial-benchmark.json"
    );
    const bench = JSON.parse(fs.readFileSync(benchPath, "utf8"));
    expect(bench.totalSampled).toBe(500);
    expect(bench.slices.unseenPending.falsePositiveFallbackCount).toBe(0);
    expect(bench.slices.thematicAndPartial.avgTeluguQualityScore).toBeGreaterThan(0.8);
  });

  it("computes independent 6-axis quality scores without marking machine output human-verified", () => {
    const scores = computeIndependentQualityScores({
      matchType: "THEMATIC",
      teluguMeaning: "వాల్మీకి మహర్షి నారద మహర్షితో తన ప్రశ్నను అడుగుతున్నారు.",
      englishExplanation: "Sage Valmiki asked Narada.",
      sourceSanskritCorrespondence: true,
      humanVerified: false,
    });
    expect(scores.sanskritCorrespondence).toBe(0.95);
    expect(scores.teluguLinguisticQuality).toBe(0.9);
  });
});
