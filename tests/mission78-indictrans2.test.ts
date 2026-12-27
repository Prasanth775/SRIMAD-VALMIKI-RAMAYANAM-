import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";

const ROOT = process.cwd();

describe("Mission 78 — Complete Kandas IndicTrans2 Telugu Explanation", () => {
  it("verifies all 23,291 records have Telugu explanations with 242 human-verified preserved and zero Devanagari leftovers", () => {
    const audit = JSON.parse(
      fs.readFileSync(
        path.join(ROOT, "reports/semantic-learning/mission78-verification-audit.json"),
        "utf8"
      )
    );
    expect(audit.totalAuthoringRecords).toBe(23291);
    expect(audit.humanVerifiedCount).toBe(242);
    expect(audit.humanVerifiedExactUnchanged).toBe(242);
    expect(audit.englishExplanationsPreserved).toBe(23291);
    expect(audit.indicTrans2Translated).toBe(23049);
    expect(audit.nonEmptyTeluguExplanations).toBe(23291);
    expect(audit.emptyTeluguExplanations).toBe(0);
    expect(audit.devanagariLeftovers).toBe(0);
    expect(audit.sargaShardFiles).toBe(648);
    expect(audit.sargaShardTotalEntries).toBe(23291);
    expect(audit.sargaShardMismatches).toBe(0);
    expect(fs.existsSync(path.join(ROOT, ".tmp_indictrans2"))).toBe(false);
  });

  it("loads English and Telugu Meaning / Explanation across all 7 Kandas without the model installed", () => {
    const kandas = [
      "bala-kanda",
      "ayodhya-kanda",
      "aranya-kanda",
      "kishkindha-kanda",
      "sundara-kanda",
      "yuddha-kanda",
      "uttara-kanda",
    ];
    for (const slug of kandas) {
      const detail = getSargaDetail(slug, 1);
      expect(detail).not.toBeNull();
      expect(detail!.shlokas.length).toBeGreaterThan(0);
      for (const s of detail!.shlokas.slice(0, 3)) {
        expect(Boolean(s.sourceExplanation && s.sourceExplanation.trim())).toBe(true);
        expect(Boolean(s.teluguExplanation && s.teluguExplanation.trim())).toBe(true);
        expect(s.teluguExplanation).not.toContain("తెలుగు అర్థం అందుబాటులో లేదు");
        expect(/[\u0900-\u097F]/.test(s.teluguExplanation || "")).toBe(false);
      }
    }
  });
});
