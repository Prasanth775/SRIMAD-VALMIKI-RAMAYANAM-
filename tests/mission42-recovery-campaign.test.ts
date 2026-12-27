import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Mission 42 — High-Coverage EN-to-TE Recovery Campaign", () => {
  it("generates all 9 required Mission 42 inventory, cluster, candidate, audit, benchmark, and coverage files", () => {
    const reportsDir = path.join(process.cwd(), "reports", "semantic-learning");
    for (const f of [
      "mission42-full-resource-inventory.json",
      "mission42-semantic-clusters.json",
      "mission42-recovery-candidates.json",
      "mission42-accepted-meanings.json",
      "mission42-rejected-candidates.json",
      "mission42-quality-audit.json",
      "mission42-benchmark.json",
      "mission42-coverage-report.json",
    ]) {
      expect(fs.existsSync(path.join(reportsDir, f))).toBe(true);
    }

    const cov = JSON.parse(
      fs.readFileSync(path.join(reportsDir, "mission42-coverage-report.json"), "utf8")
    );
    expect(cov.previousPending).toBe(11584);
    expect(cov.totalUsableMeanings).toBe(11707);
    expect(cov.remainingPending).toBe(11584);
    expect(cov.target2000Achieved).toBe(false);
    expect(cov.exactBlocker).toBeTruthy();

    const bench = JSON.parse(
      fs.readFileSync(path.join(reportsDir, "mission42-benchmark.json"), "utf8")
    );
    expect(bench.sampledTotal).toBe(500);
    expect(bench.teluguScriptPass).toBe(500);
    expect(bench.noEnglishFallbackPass).toBe(500);
    expect(bench.falsePositives).toBe(0);
  });
});
