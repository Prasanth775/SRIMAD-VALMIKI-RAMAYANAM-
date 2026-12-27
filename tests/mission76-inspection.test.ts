import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

describe("Mission 76 — Final Real-World Quality Inspection", () => {
  it("generates all 6 required Mission 76 reports and verifies UI invariants", () => {
    const requiredReports = [
      "reports/semantic-learning/mission76-real-quality-inspection.md",
      "reports/semantic-learning/mission76-seven-kanda-weakest-sargas.md",
      "reports/semantic-learning/mission76-incomplete-root-causes.json",
      "reports/semantic-learning/mission76-unsupported-classification-review.json",
      "reports/semantic-learning/mission76-ui-verification.md",
      "reports/semantic-learning/mission76-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const uiMd = fs.readFileSync(
      path.join(ROOT, "reports/semantic-learning/mission76-ui-verification.md"),
      "utf8"
    );
    expect(uiMd).toContain("sanskritPrimaryPresent**: `true`");
    expect(uiMd).toContain("noEnglishFallbackInTelugu**: `true`");
    expect(uiMd).toContain("noClassificationBadges**: `true`");
    expect(uiMd).toContain("noPadarthamOrPendingMatch**: `true`");
  });

  it("preserves 23,291 total records, 242 human-verified records, and removes duplicate negation boilerplate", () => {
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

    // 1.15.13 no longer has both near-duplicate negation sentences
    const te15 = authoring.records["1.15.13"].teluguExplanation as string;
    const negCount =
      (te15.includes("ఈ అంశంలో ప్రతికూలమైన లేదా నిషేధపూర్వకమైన భావం వ్యక్తమవుతోంది.") ? 1 : 0) +
      (te15.includes("ఈ శ్లోకంలో ప్రతికూల లేదా నిషేధపూర్వకమైన భావం వ్యక్తమవుతోంది.") ? 1 : 0);
    expect(negCount).toBeLessThanOrEqual(1);
  });
});
