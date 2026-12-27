import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "phase30-meaning-expansion");

describe("Phase 30 — Complete Shloka Meaning Length Expansion Engine", () => {
  it("generates all 7 required Phase 30 reports", () => {
    const files = [
      "phase30_length_distribution.json",
      "phase30_telugu_before_after.json",
      "phase30_english_before_after.json",
      "phase30_semantic_completeness.json",
      "phase30_kanda_breakdown.json",
      "phase30_regression_report.json",
      "PHASE30_FINAL_REPORT.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }
  });

  it("improves semantic completeness and meaning length without unsupported filler", () => {
    const len = JSON.parse(fs.readFileSync(path.join(DIR, "phase30_length_distribution.json"), "utf-8"));
    expect(len.totalRecords).toBe(22681);
    expect(len.english.unsupportedDetailCount).toBe(0);
    expect(len.telugu.unsupportedDetailCount).toBe(0);
    expect(len.english.avg).toBeGreaterThan(10);
    expect(len.telugu.avg).toBeGreaterThan(10);

    const comp = JSON.parse(fs.readFileSync(path.join(DIR, "phase30_semantic_completeness.json"), "utf-8"));
    expect(comp.telugu.semanticErrorsAfter).toBeLessThanOrEqual(comp.telugu.semanticErrorsBefore);
    expect(comp.english.semanticErrorsAfter).toBeLessThanOrEqual(comp.english.semanticErrorsBefore);
    expect(comp.telugu.regressions).toBe(0);
  });
});
