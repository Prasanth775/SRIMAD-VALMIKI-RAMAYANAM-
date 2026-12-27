import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

describe("Mission 77 — Seven-Kanda Weak-Sarga Recovery & Negation Safety Audit", () => {
  it("generates all 7 required Mission 77 reports and verifies 1,703 negation cleanups had zero reversals", () => {
    const requiredReports = [
      "reports/semantic-learning/mission77-negation-safety-audit.json",
      "reports/semantic-learning/mission77-mission76-count-reconciliation.json",
      "reports/semantic-learning/mission77-five-weak-sargas-before-after.json",
      "reports/semantic-learning/mission77-four-incorrect-samples-repair.json",
      "reports/semantic-learning/mission77-vague-explanation-recovery.json",
      "reports/semantic-learning/mission77-seven-kanda-regression.json",
      "reports/semantic-learning/mission77-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const negAudit = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission77-negation-safety-audit.json"), "utf8")
    );
    expect(negAudit.totalChangedInM76).toBe(1703);
    expect(negAudit.CORRECT_CLEANUP).toBe(1703);
    expect(negAudit.NEGATION_REVERSED).toBe(0);
    expect(negAudit.VALID_MEANING_REMOVED).toBe(0);

    const reg = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission77-seven-kanda-regression.json"), "utf8")
    );
    expect(reg.reconciliationTotal).toBe(23291);
    expect(reg.reconciliation.humanVerified).toBe(242);
    expect(reg.reconciliation.contradictoryMeanings).toBe(0);
    const sum = Object.values(reg.reconciliation as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(sum).toBe(23291);
  });

  it("preserves 23,291 total records, 242 human-verified records, and 4.11.3/4.11.76 fixes", () => {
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
