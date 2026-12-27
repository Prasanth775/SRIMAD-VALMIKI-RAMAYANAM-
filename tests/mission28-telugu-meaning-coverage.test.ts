import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";

describe("Mission 28 — Complete Telugu Meaning Coverage (EXACT, SEMANTIC, THEMATIC, STRONG_PARTIAL, PARTIAL)", () => {
  it("records exact per-match-type and corpus-wide counts in te_shloka_authoring.json", () => {
    const p = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(p, "utf8"));
    expect(d.summary.totalUploadedRecords).toBe(23291);
    expect(d.summary.byMatchType.EXACT).toBeGreaterThanOrEqual(54);
    expect(d.summary.byMatchType.EXACT + d.summary.byMatchType.SEMANTIC).toBeGreaterThanOrEqual(130);
    const matchedTotal =
      d.summary.byMatchType.EXACT +
      d.summary.byMatchType.SEMANTIC +
      d.summary.byMatchType.THEMATIC +
      d.summary.byMatchType.STRONG_PARTIAL +
      d.summary.byMatchType.PARTIAL;
    expect(matchedTotal).toBe(d.totalRecords);
    expect(matchedTotal + d.summary.byMatchType.PENDING).toBe(23291);
  });

  it("preserves 1.1.8 pilot and approved Telugu records without adding Telugu Translation to Mission 28 records", () => {
    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();

    // 1.1.8 pilot preserved
    const s8 = detail!.shlokas.find((s) => s.shlokaNumber === 8);
    expect(s8).toBeDefined();
    expect(s8!.teluguAvailable).toBe(true);
    expect(s8!.teluguExplanation).toContain("ఇక్ష్వాకు మహారాజు వంశంలో");
    expect(s8!.teluguMeaningMatchType).toBe("EXACT");

    // 1.1.2 has a THEMATIC Telugu meaning without fabricating a Telugu translation
    const s2 = detail!.shlokas.find((s) => s.shlokaNumber === 2);
    expect(s2).toBeDefined();
    expect(s2!.teluguAvailable).toBe(false);
    expect(s2!.teluguTranslation).toBe("తెలుగు అర్థం అందుబాటులో లేదు");
    expect(s2!.teluguExplanation).toBeTruthy();
    expect(["EXACT", "THEMATIC", "SEMANTIC"]).toContain(s2!.teluguMeaningMatchType);
    expect(s2!.teluguExplanation).not.toBe(s2!.sourceExplanation);
  });

  it("never displays English fallback for any record", () => {
    const qPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
    const qDoc = JSON.parse(fs.readFileSync(qPath, "utf8"));
    expect(qDoc.totalQueued).toBe(0);
    const detail = getSargaDetail(1, 1);
    expect(detail).toBeDefined();
    for (const s of detail!.shlokas) {
      expect(s.teluguExplanation).toBeTruthy();
      expect(s.teluguExplanation).not.toBe(s.sourceExplanation);
    }
  });
});
