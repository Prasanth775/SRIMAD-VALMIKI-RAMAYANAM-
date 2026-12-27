import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  normalizeCoordinate,
  loadAllLocalAlignedSources,
  selectBestAlignedCandidate,
} from "../lib/sanskrit-engine/local-source-alignment";

describe("Phase 10 — Local Translation Source Discovery & Shloka Alignment", () => {
  it("normalizes coordinate strings across dot, hyphen, and colon formats", () => {
    expect(normalizeCoordinate("1-1-1")).toBe("1.1.1");
    expect(normalizeCoordinate("5.13.52")).toBe("5.13.52");
    expect(normalizeCoordinate("6:107:1")).toBe("6.107.1");
    expect(normalizeCoordinate("invalid")).toBeNull();
  });

  it("discovers and aligns verified local sources across English and Telugu", () => {
    const { enByCoord, teByCoord, inventory } = loadAllLocalAlignedSources(process.cwd());
    expect(inventory.shlokaTatparyaVerifiedEn).toBe(57);
    expect(inventory.shlokaTatparyaVerifiedTe).toBe(57);
    expect(inventory.shlokaTranslationsExplanatoryEn).toBe(16);
    expect(inventory.shlokaTranslationsExplanatoryTe).toBe(16);
    expect(inventory.ramayanaProcessedEn).toBe(38);
    expect(inventory.characterKbEn).toBeGreaterThanOrEqual(5);
    expect(enByCoord.size).toBeGreaterThanOrEqual(100);
    expect(teByCoord.size).toBeGreaterThanOrEqual(80);

    const best111 = selectBestAlignedCandidate(enByCoord.get("1.1.1"));
    expect(best111?.status).toBe("VERIFIED");
    expect(best111?.meaning.length).toBeGreaterThan(20);
  });

  it("verifies Phase 10 report and 100+ aligned examples across all 7 Kandas", () => {
    const reportPath = path.join(process.cwd(), "reports", "phase10_alignment_report.json");
    const examplesPath = path.join(process.cwd(), "reports", "phase10_100_aligned_examples.json");

    expect(fs.existsSync(reportPath)).toBe(true);
    expect(fs.existsSync(examplesPath)).toBe(true);

    const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const examplesFile = JSON.parse(fs.readFileSync(examplesPath, "utf-8"));

    expect(report.totalUniqueShlokas).toBe(22681);

    const enSum =
      report.enTotals.VERIFIED +
      report.enTotals.NEEDS_REVIEW +
      report.enTotals.GENERATED_DRAFT +
      report.enTotals.INSUFFICIENT_EVIDENCE;
    const teSum =
      report.teTotals.VERIFIED +
      report.teTotals.NEEDS_REVIEW +
      report.teTotals.GENERATED_DRAFT +
      report.teTotals.INSUFFICIENT_EVIDENCE;

    expect(enSum).toBe(22681);
    expect(teSum).toBe(22681);
    expect(report.enTotals.VERIFIED).toBe(107);
    expect(report.teTotals.VERIFIED).toBe(84);

    expect(examplesFile.count).toBeGreaterThanOrEqual(100);
    const kandas = new Set(examplesFile.examples.map((e: { kandaName: string }) => e.kandaName));
    expect(kandas.size).toBe(7);

    for (const ex of examplesFile.examples) {
      expect(ex.originalSanskrit.length).toBeGreaterThan(0);
      expect(ex.englishSource).toBeTruthy();
      expect(ex.teluguSource).toBeTruthy();
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_DRAFT", "INSUFFICIENT_EVIDENCE"]).toContain(
        ex.englishStatus
      );
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_DRAFT", "INSUFFICIENT_EVIDENCE"]).toContain(
        ex.teluguStatus
      );
    }
  });
});
