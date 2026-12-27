import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";
import { generateShlokaMeaningOutputs } from "../lib/sanskrit-engine/meaning-generator";
import type { ShlokaTatparyaRecord } from "../lib/tatparya/tatparya-store";

describe("Phase 6 — English & Telugu Shloka Meaning Generation Engine", () => {
  it("preserves VERIFIED Tatparya without overwriting and keeps GENERATED_DRAFT strictly separate", () => {
    const sh = lookupVerifiedShloka(1, 1, 1)!;
    const pad = generatePadachheda(sh.originalSanskrit);
    const anv = analyzeAnvayaStructure(pad);
    const imr = buildShlokaIMR({
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      prevCoordinate: null,
      nextCoordinate: "1.1.2",
      padachheda: pad,
      anvaya: anv,
      hasVerifiedTatparya: true,
    });
    const layered = reconstructLayeredMeaning({ imr, padachheda: pad, anvaya: anv });

    const verifiedEn: ShlokaTatparyaRecord = {
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      language: "en",
      status: "VERIFIED",
      tatparya: "Valmiki asks Narada about the most virtuous and valiant person in the world.",
      source: "verified_test_fixture",
    };
    const pendingTe: ShlokaTatparyaRecord = {
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      language: "te",
      status: "PENDING",
      tatparya: "",
      source: "pending",
    };

    const out = generateShlokaMeaningOutputs({
      kanda: 1,
      sarga: 1,
      shloka: 1,
      originalSanskrit: sh.originalSanskrit,
      padachheda: pad,
      layered,
      existingEn: verifiedEn,
      existingTe: pendingTe,
    });

    expect(out.coordinate).toBe("1.1.1");
    expect(out.statusEn).toBe("VERIFIED");
    expect(out.tatparyaEn).toBe(verifiedEn.tatparya);
    expect(out.completeMeaningEn).toBe(verifiedEn.tatparya);
    expect(out.statusTe).not.toBe("VERIFIED");
    expect(["GENERATED_DRAFT", "UNAVAILABLE"]).toContain(out.statusTe);
    expect(out.tatparyaTe).toBe("");
    expect(Array.isArray(out.evidenceSources)).toBe(true);
    expect(Array.isArray(out.unresolvedTokens)).toBe(true);
    expect(Array.isArray(out.ambiguousTokens)).toBe(true);
  });

  it("never marks unverified shloka outputs as VERIFIED", () => {
    const sh = lookupVerifiedShloka(6, 107, 2)!;
    const pad = generatePadachheda(sh.originalSanskrit);
    const anv = analyzeAnvayaStructure(pad);
    const imr = buildShlokaIMR({
      kanda: 6,
      sarga: 107,
      shloka: 2,
      coordinate: "6.107.2",
      prevCoordinate: "6.107.1",
      nextCoordinate: "6.107.3",
      padachheda: pad,
      anvaya: anv,
      hasVerifiedTatparya: false,
    });
    const layered = reconstructLayeredMeaning({ imr, padachheda: pad, anvaya: anv });

    const pendingEn: ShlokaTatparyaRecord = {
      kanda: 6,
      sarga: 107,
      shloka: 2,
      coordinate: "6.107.2",
      language: "en",
      status: "PENDING",
      tatparya: "",
      source: "pending",
    };
    const pendingTe: ShlokaTatparyaRecord = {
      ...pendingEn,
      language: "te",
    };

    const out = generateShlokaMeaningOutputs({
      kanda: 6,
      sarga: 107,
      shloka: 2,
      originalSanskrit: sh.originalSanskrit,
      padachheda: pad,
      layered,
      existingEn: pendingEn,
      existingTe: pendingTe,
    });

    expect(out.statusEn).not.toBe("VERIFIED");
    expect(out.statusTe).not.toBe("VERIFIED");
    expect(out.tatparyaEn).toBe("");
    expect(out.tatparyaTe).toBe("");
  });

  it("verifies Phase 6 full corpus report and 100-sample inspection artifact", () => {
    const reportPath = path.join(process.cwd(), "reports", "phase6_meaning_generation_report.json");
    const samplePath = path.join(process.cwd(), "reports", "phase6_100_sample_inspection.json");

    expect(fs.existsSync(reportPath)).toBe(true);
    expect(fs.existsSync(samplePath)).toBe(true);

    const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const sampleFile = JSON.parse(fs.readFileSync(samplePath, "utf-8"));

    expect(report.totalUniqueShlokas).toBe(22681);

    const enSum =
      report.enTotals.VERIFIED +
      report.enTotals.NEEDS_REVIEW +
      report.enTotals.GENERATED_DRAFT +
      report.enTotals.UNAVAILABLE;
    const teSum =
      report.teTotals.VERIFIED +
      report.teTotals.NEEDS_REVIEW +
      report.teTotals.GENERATED_DRAFT +
      report.teTotals.UNAVAILABLE;

    expect(enSum).toBe(22681);
    expect(teSum).toBe(22681);
    expect(report.enTotals.VERIFIED).toBe(57);
    expect(report.teTotals.VERIFIED).toBe(57);
    expect(report.enTotals.NEEDS_REVIEW).toBe(23);
    expect(report.teTotals.NEEDS_REVIEW).toBe(23);

    expect(sampleFile.count).toBe(100);
    expect(Array.isArray(sampleFile.samples)).toBe(true);
    expect(sampleFile.samples).toHaveLength(100);

    for (const sample of sampleFile.samples) {
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_DRAFT", "UNAVAILABLE"]).toContain(
        sample.statusEn
      );
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_DRAFT", "UNAVAILABLE"]).toContain(
        sample.statusTe
      );
      if (sample.statusEn === "GENERATED_DRAFT") {
        expect(sample.completeMeaningEn.length).toBeGreaterThan(0);
        expect(sample.tatparyaEn.length).toBeGreaterThan(0);
      } else if (sample.statusEn === "UNAVAILABLE") {
        expect(sample.completeMeaningEn).toBe("");
        expect(sample.tatparyaEn).toBe("");
      }
      if (sample.statusTe === "GENERATED_DRAFT") {
        expect(sample.completeMeaningTe.length).toBeGreaterThan(0);
        expect(sample.tatparyaTe.length).toBeGreaterThan(0);
      } else if (sample.statusTe === "UNAVAILABLE") {
        expect(sample.completeMeaningTe).toBe("");
        expect(sample.tatparyaTe).toBe("");
      }
    }
  });
});
