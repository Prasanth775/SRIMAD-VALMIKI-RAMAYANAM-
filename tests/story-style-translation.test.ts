import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";
import { generateEnglishStoryTranslation } from "../lib/sanskrit-engine/story-style-en-translator";
import { generateTeluguStoryTranslation } from "../lib/sanskrit-engine/story-style-te-translator";
import type { ShlokaTatparyaRecord } from "../lib/tatparya/tatparya-store";

describe("Story-Style Semantic Translation Generators (English + Telugu)", () => {
  it("preserves VERIFIED meanings in both dedicated English and Telugu translators", () => {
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
      tatparya: "Sage Valmiki asked Narada about who in the world embodies all noble virtues.",
      source: "verified_test_fixture",
    };
    const verifiedTe: ShlokaTatparyaRecord = {
      ...verifiedEn,
      language: "te",
      tatparya: "వాల్మీకి మహర్షి నారదుని లోకంలో సద్గుణవంతుడైన మహాపురుషుడు ఎవరని అడిగారు.",
    };

    const enRes = generateEnglishStoryTranslation({
      padachheda: pad,
      layered,
      existingEn: verifiedEn,
    });
    const teRes = generateTeluguStoryTranslation({
      padachheda: pad,
      layered,
      existingTe: verifiedTe,
    });

    expect(enRes.status).toBe("VERIFIED");
    expect(enRes.translation).toBe(verifiedEn.tatparya);
    expect(teRes.status).toBe("VERIFIED");
    expect(teRes.translation).toBe(verifiedTe.tatparya);
  });

  it("never fabricates translations or promotes drafts to VERIFIED when evidence is insufficient", () => {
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

    const enRes = generateEnglishStoryTranslation({ padachheda: pad, layered, existingEn: pendingEn });
    const teRes = generateTeluguStoryTranslation({ padachheda: pad, layered, existingTe: pendingTe });

    expect(enRes.status).not.toBe("VERIFIED");
    expect(teRes.status).not.toBe("VERIFIED");
    expect(enRes.translation).not.toMatch(/\((neuter|masculine|feminine)\)/i);
    expect(teRes.translation).not.toMatch(/\((neuter|masculine|feminine)\)/i);
  });

  it("verifies full 22,681-shloka story-style report and 7-Kanda sample evaluation", () => {
    const reportPath = path.join(process.cwd(), "reports", "story_style_translation_report.json");
    const evalPath = path.join(process.cwd(), "reports", "story_style_sample_evaluation.json");

    expect(fs.existsSync(reportPath)).toBe(true);
    expect(fs.existsSync(evalPath)).toBe(true);

    const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const evalData = JSON.parse(fs.readFileSync(evalPath, "utf-8"));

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
    expect(report.enTotals.VERIFIED).toBeGreaterThanOrEqual(57);
    expect(report.teTotals.VERIFIED).toBeGreaterThanOrEqual(57);

    const kandasRepresented = new Set(evalData.samples.map((s: { kandaName: string }) => s.kandaName));
    expect(kandasRepresented.size).toBe(7);

    for (const s of evalData.samples) {
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_DRAFT", "INSUFFICIENT_EVIDENCE"]).toContain(s.en.status);
      expect(["VERIFIED", "NEEDS_REVIEW", "GENERATED_DRAFT", "INSUFFICIENT_EVIDENCE"]).toContain(s.te.status);
      if (s.en.status === "INSUFFICIENT_EVIDENCE") expect(s.en.translation).toBe("");
      if (s.te.status === "INSUFFICIENT_EVIDENCE") expect(s.te.translation).toBe("");
    }
  });
});
