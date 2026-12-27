import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";

describe("Mission 30 — Deep Thematic Meaning Enrichment & Partial Reduction", () => {
  it("enforces Sanskrit correspondence and provenance on 100% of matched records in te_shloka_authoring.json", () => {
    const p = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(p, "utf8"));
    expect(d.schemaVersion).toBeGreaterThanOrEqual(3);
    expect(d.summary.totalUploadedRecords).toBe(23291);
    expect(d.summary.byMatchType.EXACT).toBeGreaterThanOrEqual(54);
    expect(d.summary.byMatchType.EXACT + d.summary.byMatchType.SEMANTIC + d.summary.byMatchType.THEMATIC).toBeGreaterThanOrEqual(4408);
    expect(d.summary.rejectedGenericCount).toBe(2939);

    for (const rec of Object.values(d.records) as Array<any>) {
      expect(rec.explanationEvidence).toBeTruthy();
      expect(rec.provenance?.uploadedSource).toBeTruthy();
      expect(rec.teluguMeaning).not.toBe(rec.englishExplanation);
    }
  });

  it("verifies the 5-category quality benchmark report exists and has zero English fallback", () => {
    const bp = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission30-quality-benchmark.json"
    );
    const bench = JSON.parse(fs.readFileSync(bp, "utf8"));
    expect(bench.summary.THEMATIC.sampled).toBe(100);
    expect(bench.summary.THEMATIC.englishFallbackCount).toBe(0);
    expect(bench.summary.PARTIAL.sampled).toBe(100);
    expect(bench.summary.PARTIAL.withPartialNote).toBe(100);
    expect(bench.summary.STRONG_PARTIAL.sampled).toBe(100);
    expect(bench.summary.SEMANTIC.sampled).toBe(82);
    expect(bench.summary.PENDING.sampled).toBe(100);
  });

  it("preserves 1.1.8 pilot and exposes explanation without Telugu Translation for Mission 30 records", () => {
    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();
    const s8 = detail!.shlokas.find((s) => s.shlokaNumber === 8);
    expect(s8?.teluguMeaningMatchType).toBe("EXACT");
    expect(s8?.teluguAvailable).toBe(true);

    const s2 = detail!.shlokas.find((s) => s.shlokaNumber === 2);
    expect(["EXACT", "THEMATIC", "SEMANTIC"]).toContain(s2?.teluguMeaningMatchType);
    expect(s2?.teluguAvailable).toBe(false);
    expect(s2?.teluguTranslation).toBe("తెలుగు అర్థం అందుబాటులో లేదు");
  });
});
