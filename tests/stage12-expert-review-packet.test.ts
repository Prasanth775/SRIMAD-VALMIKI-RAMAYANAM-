import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage12-expert-review-packet");

describe("Stage 12 — Sanskrit Expert Review Packet", () => {
  it("generates all 6 required packet files plus printable PDF with unverified machine labels", () => {
    const files = [
      "expert-review-guide.md",
      "first-10-review-packets.md",
      "first-10-machine-hypotheses.json",
      "reviewer-checklist.md",
      "stage12-readiness-report.json",
      "stage12-final-summary.md",
      "first-10-review-packets.pdf",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const hyp = JSON.parse(fs.readFileSync(path.join(DIR, "first-10-machine-hypotheses.json"), "utf-8"));
    expect(hyp.count).toBe(10);
    expect(hyp.label).toBe("MACHINE HYPOTHESIS — NOT HUMAN VERIFIED");
    expect(hyp.items.every((x: any) => x.machineHypothesisLabel === "MACHINE HYPOTHESIS — NOT HUMAN VERIFIED")).toBe(true);

    const readiness = JSON.parse(fs.readFileSync(path.join(DIR, "stage12-readiness-report.json"), "utf-8"));
    expect(readiness.all10OriginalSanskritIncluded).toBe(true);
    expect(readiness.allMachineHypothesesLabeledUnverified).toBe(true);
    expect(readiness.pdfExportSucceeded).toBe(true);
    expect(readiness.actualHumanReviewsOccurred).toBe(0);
    expect(readiness.reviewStorePendingCount).toBe(210);
    expect(readiness.originalKandaSha256Verified).toBe(true);
  });
});
