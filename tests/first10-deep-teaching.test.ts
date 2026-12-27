import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { reconstructSargaCompositionalMeanings } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

const ROOT = process.cwd();

describe("First 10 Valmiki Ramayana Shlokas (1.1.1–1.1.10) Deep Teaching", () => {
  it("resolves all words, Anvaya, Telugu, and English for 1.1.1–1.1.10 with 0 unresolved tokens", () => {
    const { shlokasByKanda } = loadAndValidateOriginalCorpus();
    const first10 = (shlokasByKanda.get(1) || []).filter(
      (s) => s.sarga === 1 && s.shloka >= 1 && s.shloka <= 10
    );
    expect(first10.length).toBe(10);

    const results = reconstructSargaCompositionalMeanings({ shlokas: first10, split: "train" });
    expect(results.length).toBe(10);

    for (const r of results) {
      expect(r.unresolvedWords).toEqual([]);
      expect(r.anvaya.length).toBeGreaterThan(0);
      expect(r.englishStatus).toBe("COMPLETE_SUPPORTED");
      expect(r.teluguStatus).toBe("COMPLETE_SUPPORTED");
      expect(r.humanVerified).toBe(false);
    }

    // Verify specific bug fixes
    const r2 = results.find((r) => r.coordinate === "1.1.2")!;
    expect(r2.wordMeanings.some((w) => w.word === "साम्प्रतं")).toBe(true);
    expect(r2.englishMeaning).toContain("Who");
    expect(r2.englishMeaning).not.toContain("in this? in this");

    const r9 = results.find((r) => r.coordinate === "1.1.9")!;
    expect(r9.englishMeaning).toMatch(/^He is /);
    expect(r9.teluguMeaning).toContain("బుద్ధిమంతుడు");
  });

  it("generates first10-report.json and first10-summary.md with unchanged Kanda hashes", () => {
    const dir = path.join(ROOT, "reports", "first10-deep-teaching");
    expect(fs.existsSync(path.join(dir, "first10-report.json"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "first10-summary.md"))).toBe(true);
    const rep = JSON.parse(fs.readFileSync(path.join(dir, "first10-report.json"), "utf-8"));
    expect(rep.totalEvaluated).toBe(10);
    expect(rep.passedCount).toBe(10);
    expect(rep.independentlyVerifiedCount).toBe(0);
    expect(rep.originalKandaSha256Verified).toBe(true);
  });
});
