import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

describe("Mission 75 — Final Content Repair & Real-World Shloka Quality", () => {
  it("generates all 7 required Mission 75 reports and reconciles all 23,291 records without double-counting", () => {
    const requiredReports = [
      "reports/semantic-learning/mission75-unsupported-repair.json",
      "reports/semantic-learning/mission75-incomplete-recovery.json",
      "reports/semantic-learning/mission75-review-resolution.json",
      "reports/semantic-learning/mission75-seven-kanda-quality.json",
      "reports/semantic-learning/mission75-200-shloka-review.md",
      "reports/semantic-learning/mission75-fresh-validation.json",
      "reports/semantic-learning/mission75-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const kanda = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission75-seven-kanda-quality.json"), "utf8")
    );
    expect(kanda.reconciliationTotal).toBe(23291);
    expect(kanda.reconciliation.humanVerified).toBe(242);
    expect(kanda.sevenKandaSummary.length).toBe(7);
    const sum = Object.values(kanda.reconciliation as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(sum).toBe(23291);

    const fresh = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission75-fresh-validation.json"), "utf8")
    );
    expect(fresh.freshValidation.total).toBeGreaterThanOrEqual(950);
    expect(fresh.freshValidation.characterAccuracy).toBeGreaterThan(0.98);
    expect(fresh.freshValidation.falseAcceptance).toBe(0);
  });

  it("preserves 23,291 total records, 242 human-verified records, and 4.11.3/4.11.76 in te_shloka_authoring.json", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);

    let hv = 0;
    for (const r of Object.values(authoring.records) as any[]) {
      if (r.provenance?.humanVerified || r.authoringStatus === "VERIFIED") hv++;
    }
    expect(hv).toBe(242);

    expect(authoring.records["4.11.3"].teluguExplanation).toMatch(/వాలి|వాలీ/);
    expect(authoring.records["4.11.3"].teluguExplanation).not.toContain("రావణ");
    expect(authoring.records["4.11.76"].teluguExplanation).toMatch(/ఋష్యమూక|ఋషముక/);
    expect(authoring.records["4.11.76"].teluguExplanation).not.toContain("ముహూర్తంలో");
  });
});
