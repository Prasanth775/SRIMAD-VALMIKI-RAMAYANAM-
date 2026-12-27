import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "phase28-independent-audit");

describe("Phase 28 — 100-Shloka Independent Semantic Accuracy Audit", () => {
  it("generates all 8 required Phase 28 artifacts", () => {
    const files = [
      "audit_100_shlokas.json",
      "telugu_accuracy_report.json",
      "english_accuracy_report.json",
      "per_kanda_accuracy.json",
      "root_cause_analysis.json",
      "human_review_queue.json",
      "phase28_summary.json",
      "PHASE28_FINAL_REPORT.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }
  });

  it("audits exactly 100 unique shlokas with the required 7-Kanda allocation", () => {
    const audit = JSON.parse(fs.readFileSync(path.join(DIR, "audit_100_shlokas.json"), "utf-8"));
    expect(audit.total).toBe(100);
    expect(audit.items.length).toBe(100);

    const coords = new Set(audit.items.map((x: { coordinate: string }) => x.coordinate));
    expect(coords.size).toBe(100);

    const byKanda: Record<string, number> = {};
    for (const x of audit.items) {
      byKanda[x.kandaName] = (byKanda[x.kandaName] || 0) + 1;
    }
    expect(byKanda["Bala Kanda"]).toBe(14);
    expect(byKanda["Ayodhya Kanda"]).toBe(19);
    expect(byKanda["Aranya Kanda"]).toBe(11);
    expect(byKanda["Kishkindha Kanda"]).toBe(10);
    expect(byKanda["Sundara Kanda"]).toBe(12);
    expect(byKanda["Yuddha Kanda"]).toBe(23);
    expect(byKanda["Uttara Kanda"]).toBe(11);
  });
});
