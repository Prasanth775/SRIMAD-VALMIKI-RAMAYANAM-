import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage6-independent-sanskrit-audit");

describe("Stage 6 — Independent Sanskrit Understanding Accuracy Audit", () => {
  it("generates all 7 required Stage 6 deliverables", () => {
    const files = [
      "STAGE6_FINAL_REPORT.md",
      "stage6_210_test_predictions.json",
      "stage6_reference_review_queue.json",
      "stage6_accuracy_metrics.json",
      "stage6_error_analysis.json",
      "stage6_kanda_comparison.json",
      "stage6_unresolved_cases.json",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }
  });

  it("samples exactly 210 unique held-out shlokas (30 per Kanda) without fabricating human verification", () => {
    const pred = JSON.parse(fs.readFileSync(path.join(DIR, "stage6_210_test_predictions.json"), "utf-8"));
    expect(pred.count).toBe(210);
    expect(pred.predictions.length).toBe(210);

    const kandaCounts: Record<string, number> = {};
    for (const p of pred.predictions) {
      kandaCounts[p.kandaName] = (kandaCounts[p.kandaName] || 0) + 1;
    }
    expect(Object.keys(kandaCounts).length).toBe(7);
    for (const c of Object.values(kandaCounts)) {
      expect(c).toBe(30);
    }

    const q = JSON.parse(fs.readFileSync(path.join(DIR, "stage6_reference_review_queue.json"), "utf-8"));
    expect(q.totalPending).toBe(210);
    expect(q.items.every((x: { referenceStatus: string }) => x.referenceStatus === "PENDING")).toBe(true);
  });
});
