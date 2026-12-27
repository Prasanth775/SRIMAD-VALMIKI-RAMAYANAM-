import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";

describe("Mission 45 — Advanced EN-to-TE Semantic & Thematic Recovery", () => {
  it("recovers 197 new STRONG_PARTIAL and THEMATIC meanings, reaching 11,904 / 23,291 (51.11%)", () => {
    const reportsDir = path.join(process.cwd(), "reports", "semantic-learning");
    for (const f of [
      "mission45-recovery-results.json",
      "mission45-semantic-benchmark.json",
      "mission45-thematic-benchmark.json",
      "mission45-quality-audit.json",
      "mission45-final-coverage.json",
    ]) {
      expect(fs.existsSync(path.join(reportsDir, f))).toBe(true);
    }

    const cov = JSON.parse(
      fs.readFileSync(path.join(reportsDir, "mission45-final-coverage.json"), "utf8")
    );
    expect(cov.oldMatched).toBe(11707);
    expect(cov.newlyRecovered).toBe(197);
    expect(cov.newMatched).toBe(11904);
    expect(cov.remainingPending).toBe(11387);
    expect(cov.newCoveragePercent).toBe(51.11);
  });

  it("serves newly recovered Mission 45 Telugu explanations through per-Sarga shards without English fallback", () => {
    const res = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "reports", "semantic-learning", "mission45-recovery-results.json"),
        "utf8"
      )
    );
    const sample = res.sampleRecovered[0];
    expect(sample).toBeDefined();
    const [k, s, v] = String(sample.coordinate).split(".").map(Number);
    const detail = getSargaDetail(k, s);
    expect(detail).not.toBeNull();
    const item = detail!.shlokas.find((x) => x.shlokaNumber === v);
    expect(item).toBeDefined();
    expect(item!.teluguExplanation).toMatch(/[\u0C00-\u0C7F]/);
    expect(item!.teluguExplanation).not.toBe(item!.sourceExplanation);
    expect(["EXACT", "SEMANTIC", "THEMATIC"]).toContain(item!.teluguMeaningMatchType);
  });
});
