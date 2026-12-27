import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

describe("Mission 74 — Final Valmiki Ramayana Corpus Accuracy Certification", () => {
  it("generates all 8 required Mission 74 certification reports and reconciles exactly 23,291 records", () => {
    const requiredReports = [
      "reports/semantic-learning/mission74-unsupported-addition-audit.json",
      "reports/semantic-learning/mission74-contradiction-audit.json",
      "reports/semantic-learning/mission74-incomplete-meaning-recovery.json",
      "reports/semantic-learning/mission74-review-required-resolution.json",
      "reports/semantic-learning/mission74-fresh-blind-benchmark.json",
      "reports/semantic-learning/mission74-seven-kanda-quality-report.json",
      "reports/semantic-learning/mission74-before-after-review.md",
      "reports/semantic-learning/mission74-final-certification.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const kandaReport = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission74-seven-kanda-quality-report.json"), "utf8")
    );
    expect(kandaReport.reconciliationTotal).toBe(23291);
    expect(kandaReport.reconciliation.humanVerified).toBe(242);
    expect(kandaReport.reconciliation.contradictoryMeanings).toBe(0);
    const sum = Object.values(kandaReport.reconciliation as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(sum).toBe(23291);

    const blind = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission74-fresh-blind-benchmark.json"), "utf8")
    );
    expect(blind.diverse1050.total).toBeGreaterThanOrEqual(1000);
    expect(blind.difficult504.total).toBeGreaterThanOrEqual(500);
    expect(blind.adversarial308.total).toBeGreaterThanOrEqual(300);
    expect(blind.adversarial308.detectionRate).toBeGreaterThan(0.95);
  });

  it("preserves 23,291 total records, 4.11.3/4.11.76 fixes, and 242 human-verified records in te_shloka_authoring.json", () => {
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
