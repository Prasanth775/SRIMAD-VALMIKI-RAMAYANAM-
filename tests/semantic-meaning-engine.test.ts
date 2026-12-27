import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";
import {
  generateSemanticMeaning,
  sanitizeGlossForNaturalText,
} from "../lib/sanskrit-engine/semantic-meaning-engine";
import type { ShlokaTatparyaRecord } from "../lib/tatparya/tatparya-store";

describe("Semantic Meaning Generation Engine (English + Telugu)", () => {
  it("strips raw grammatical parentheticals from glosses", () => {
    expect(sanitizeGlossForNaturalText("This (neuter); that")).toBe("This");
    expect(sanitizeGlossForNaturalText("valorous (masculine)")).toBe("valorous");
  });

  it("preserves VERIFIED Tatparya without overwriting and propagates Sarga context to subsequent shlokas", () => {
    const sh1 = lookupVerifiedShloka(1, 1, 1)!;
    const pad1 = generatePadachheda(sh1.originalSanskrit);
    const anv1 = analyzeAnvayaStructure(pad1);
    const imr1 = buildShlokaIMR({
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      prevCoordinate: null,
      nextCoordinate: "1.1.2",
      padachheda: pad1,
      anvaya: anv1,
      hasVerifiedTatparya: true,
    });
    const layered1 = reconstructLayeredMeaning({ imr: imr1, padachheda: pad1, anvaya: anv1 });

    const verifiedEn: ShlokaTatparyaRecord = {
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      language: "en",
      status: "VERIFIED",
      tatparya: "Sage Valmiki inquired of Narada about who in the world embodies all noble virtues.",
      source: "verified_test_fixture",
    };
    const verifiedTe: ShlokaTatparyaRecord = {
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      language: "te",
      status: "VERIFIED",
      tatparya: "వాల్మీకి మహర్షి నారదుని లోకంలో సద్గుణవంతుడైన మహాపురుషుడు ఎవరని అడిగారు.",
      source: "verified_test_fixture",
    };

    const res1 = generateSemanticMeaning({
      kanda: 1,
      sarga: 1,
      shloka: 1,
      originalSanskrit: sh1.originalSanskrit,
      padachheda: pad1,
      layered: layered1,
      existingEn: verifiedEn,
      existingTe: verifiedTe,
      sargaContext: null,
    });

    expect(res1.record.statusEn).toBe("VERIFIED");
    expect(res1.record.statusTe).toBe("VERIFIED");
    expect(res1.record.frameType).toBe("VERIFIED_EXISTING");
    expect(res1.record.semanticMeaningEn).toBe(verifiedEn.tatparya);
    expect(res1.record.semanticMeaningTe).toBe(verifiedTe.tatparya);
    expect(res1.nextContext.kanda).toBe(1);
    expect(res1.nextContext.sarga).toBe(1);
  });

  it("never marks generated drafts as VERIFIED and never emits raw grammar tags", () => {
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
    const pendingTe: ShlokaTatparyaRecord = { ...pendingEn, language: "te" };

    const { record } = generateSemanticMeaning({
      kanda: 6,
      sarga: 107,
      shloka: 2,
      originalSanskrit: sh.originalSanskrit,
      padachheda: pad,
      layered,
      existingEn: pendingEn,
      existingTe: pendingTe,
    });

    expect(record.statusEn).not.toBe("VERIFIED");
    expect(record.statusTe).not.toBe("VERIFIED");
    expect(record.semanticMeaningEn).not.toMatch(/\((neuter|masculine|feminine|case\s*\d)\)/i);
    expect(record.semanticMeaningTe).not.toMatch(/\((neuter|masculine|feminine|case\s*\d)\)/i);
  });

  it("verifies full 22,681-shloka semantic meaning report and 100-sample inspection file", () => {
    const reportPath = path.join(process.cwd(), "reports", "semantic_meaning_generation_report.json");
    const samplePath = path.join(process.cwd(), "reports", "semantic_meaning_100_sample_inspection.json");

    expect(fs.existsSync(reportPath)).toBe(true);
    expect(fs.existsSync(samplePath)).toBe(true);

    const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const sampleFile = JSON.parse(fs.readFileSync(samplePath, "utf-8"));

    expect(report.totalUniqueShlokas).toBe(22681);

    const enSum =
      report.enTotals.VERIFIED +
      report.enTotals.NEEDS_REVIEW +
      report.enTotals.GENERATED_SEMANTIC_DRAFT +
      report.enTotals.INSUFFICIENT_EVIDENCE;
    const teSum =
      report.teTotals.VERIFIED +
      report.teTotals.NEEDS_REVIEW +
      report.teTotals.GENERATED_SEMANTIC_DRAFT +
      report.teTotals.INSUFFICIENT_EVIDENCE;

    expect(enSum).toBe(22681);
    expect(teSum).toBe(22681);
    expect(report.enTotals.VERIFIED).toBeGreaterThanOrEqual(57);
    expect(report.teTotals.VERIFIED).toBeGreaterThanOrEqual(57);

    expect(sampleFile.count).toBeGreaterThan(0);
    expect(sampleFile.count).toBeLessThanOrEqual(100);
    for (const s of sampleFile.samples) {
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_SEMANTIC_DRAFT", "INSUFFICIENT_EVIDENCE"]).toContain(
        s.statusEn
      );
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_SEMANTIC_DRAFT", "INSUFFICIENT_EVIDENCE"]).toContain(
        s.statusTe
      );
      if (s.statusEn === "GENERATED_SEMANTIC_DRAFT") {
        expect(s.semanticMeaningEn.length).toBeGreaterThan(0);
        expect(s.semanticMeaningEn).not.toMatch(/\((neuter|masculine|feminine|case\s*\d)\)/i);
      }
      if (s.statusTe === "GENERATED_SEMANTIC_DRAFT") {
        expect(s.semanticMeaningTe.length).toBeGreaterThan(0);
      }
      if (s.statusEn === "INSUFFICIENT_EVIDENCE") {
        expect(s.semanticMeaningEn).toBe("");
      }
      if (s.statusTe === "INSUFFICIENT_EVIDENCE") {
        expect(s.semanticMeaningTe).toBe("");
      }
    }
  });
});
