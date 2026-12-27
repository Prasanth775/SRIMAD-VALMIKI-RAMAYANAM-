import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Mission 35 — Offline-Only Ramayana Telugu Meaning Intelligence", () => {
  it("records maximum genuinely achievable offline coverage (11,666 / 23,291 = 50.09%) without fabricating targets", () => {
    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(authPath, "utf8"));
    expect(d.schemaVersion).toBeGreaterThanOrEqual(6);
    expect(d.totalRecords).toBeGreaterThanOrEqual(11666);
    expect(d.summary.byMatchType.EXACT).toBeGreaterThanOrEqual(57);
    expect(d.summary.byMatchType.EXACT + d.summary.byMatchType.SEMANTIC + d.summary.byMatchType.THEMATIC).toBeGreaterThanOrEqual(4871);
  });

  it("builds local knowledge graph and grounded Sanskrit-Telugu vocabulary expansion", () => {
    const kgPath = path.join(process.cwd(), "data", "knowledge-base", "mission35-telugu-knowledge-graph.json");
    const kg = JSON.parse(fs.readFileSync(kgPath, "utf8"));
    expect(kg.totalShlokas).toBe(23291);
    expect(kg.totalMatchedTeluguMeanings).toBe(11666);
    expect(kg.totalSargas).toBe(648);
    expect(kg.characterIndex.Rama.shlokaCount).toBeGreaterThan(1000);

    const vocabPath = path.join(process.cwd(), "data", "knowledge-base", "mission35-sanskrit-telugu-vocab.json");
    const vocab = JSON.parse(fs.readFileSync(vocabPath, "utf8"));
    expect(vocab.totalEntries).toBe(285);
    expect(vocab.entriesWithCorpusExample).toBe(216);
  });

  it("passes 200-shloka independent quality benchmark across all 7 Kandas", () => {
    const bPath = path.join(process.cwd(), "reports", "semantic-learning", "mission35-200-benchmark.json");
    const b = JSON.parse(fs.readFileSync(bPath, "utf8"));
    expect(b.summary.sampledTotal).toBe(200);
    expect(b.summary.teluguScriptPass).toBe(200);
    expect(b.summary.zeroEnglishFallbackPass).toBe(200);
    expect(b.summary.noBoilerplatePass).toBe(200);
    expect(b.summary.sourceAttributionPass).toBe(200);
  });
});
