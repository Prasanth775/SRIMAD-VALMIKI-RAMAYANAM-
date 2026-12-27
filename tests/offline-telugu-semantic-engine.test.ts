import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { loadAndValidateOriginalCorpus, KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineToTelugu } from "../lib/offline-telugu-semantic-engine/pipeline";
import {
  getOfflineTeluguSemanticMeaning,
  getSargaOfflineTeluguSemanticMeanings,
} from "../lib/offline-telugu-semantic-engine/dataset-store";

import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";

const VALID_STATUSES = new Set([
  "HIGH_CONFIDENCE",
  "MEDIUM_CONFIDENCE",
  "LOW_CONFIDENCE",
  "APPROXIMATE",
]);

const VALID_OUTPUT_TYPES = new Set([
  "EXACT_SEMANTIC",
  "THEMATIC",
  "PARTIAL",
  "LEXICAL_FRAGMENT",
  "UNRECOVERABLE",
  "INSUFFICIENT_EVIDENCE",
]);

describe("Offline Telugu Semantic Translation Engine & Complete 22,681-Shloka Dataset", () => {
  it("validates all 22,742 raw rows and 22,681 unique coordinates across 7 Kandas", () => {
    const { summary } = loadAndValidateOriginalCorpus(process.cwd());
    expect(summary.totalRawRows).toBe(22742);
    expect(summary.totalUniqueCoordinates).toBe(22681);
    expect(summary.duplicateCoordinateCount).toBe(61);
    expect(summary.missingOrInvalidRows).toBe(0);
    expect(Object.keys(summary.perKanda)).toHaveLength(7);
  });

  it("prevents Phase 2 regression errors and always produces non-empty Telugu output", () => {
    const { shlokasByKanda } = loadAndValidateOriginalCorpus(process.cwd());
    const find = (k: number, coord: string) =>
      (shlokasByKanda.get(k) || []).find((x) => x.coordinate === coord)!;

    const fakeCtx = {
      kaanda: 3,
      sarga: 31,
      activeSpeaker: { sanskrit: "दशरथः", te: "దశరథ మహారాజు" },
      activeListener: null,
      activeActor: { sanskrit: "रामः", te: "శ్రీరాముడు" },
      recentEntities: [],
      lastCoordinate: "3.31.20",
    };

    // 2.55.16: Must produce valid Telugu output without wrong FULL_SYNTACTIC Rama attribution
    const r2 = translateShlokaOfflineToTelugu({ input: find(2, "2.55.16"), sargaContext: fakeCtx });
    expect(VALID_STATUSES.has(r2.record.status)).toBe(true);
    expect(VALID_OUTPUT_TYPES.has(r2.record.outputType)).toBe(true);

    // 3.31.21: Must not leak Dasharatha onto Ravana
    const r3 = translateShlokaOfflineToTelugu({ input: find(3, "3.31.21"), sargaContext: fakeCtx });
    expect(r3.record.teluguSemanticMeaning).not.toContain("దశరథ");

    // 3.56.23: Must not produce ungrammatical "పలికారు లేదు"
    const r3neg = translateShlokaOfflineToTelugu({ input: find(3, "3.56.23"), sargaContext: null });
    expect(r3neg.record.teluguSemanticMeaning).not.toContain("పలికారు లేదు");

    // 5.15.54: Must identify Hanuman (వాయుపుత్రుడైన హనుమంతుడు)
    const r5 = translateShlokaOfflineToTelugu({ input: find(5, "5.15.54"), sargaContext: fakeCtx });
    expect(r5.record.teluguSemanticMeaning).toContain("హనుమంతుడు");
    expect(r5.record.teluguSemanticMeaning).not.toMatch(/[A-Za-z]/);
  });

  it("verifies all 22,681 records across all 7 Kandas are non-empty, pure Telugu, and properly structured", () => {
    const outDir = path.join(process.cwd(), "data", "valmiki-telugu-semantic");
    const manifestPath = path.join(outDir, "manifest.json");
    const evalPath = path.join(process.cwd(), "reports", "offline_telugu_semantic_evaluation.json");

    expect(fs.existsSync(manifestPath)).toBe(true);
    expect(fs.existsSync(evalPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    expect(manifest.corpusValidation.totalUniqueCoordinates).toBe(22681);
    expect(manifest.nonEmptyCount + manifest.emptyCount).toBe(22681);
    expect(manifest.prohibitedFillerCount).toBe(0);
    expect(manifest.kandaSargaPrefixCount).toBe(0);
    expect(manifest.nonEmptyCount).toBe(5367);
    expect(manifest.emptyCount).toBe(17314);
    expect(manifest.totals.HIGH_CONFIDENCE).toBe(73);
    expect(manifest.outputTypeTotals.EXACT_SEMANTIC).toBe(79);
    const outSum =
      manifest.outputTypeTotals.EXACT_SEMANTIC +
      manifest.outputTypeTotals.THEMATIC +
      manifest.outputTypeTotals.PARTIAL +
      manifest.outputTypeTotals.UNRECOVERABLE;
    expect(outSum).toBe(22681);
    expect(manifest.originalCorpusSha256Verified).toBe(true);

    let sumRecords = 0;
    for (const spec of KANDA_CORPUS_SPECS) {
      const kPath = path.join(outDir, spec.out);
      expect(fs.existsSync(kPath)).toBe(true);
      const kData = JSON.parse(fs.readFileSync(kPath, "utf-8"));
      const keys = Object.keys(kData.records);
      expect(keys.length).toBe(kData.totalShlokas);
      sumRecords += keys.length;

      for (const coord of keys) {
        const rec = kData.records[coord];
        expect(VALID_STATUSES.has(rec.status)).toBe(true);
        expect(VALID_OUTPUT_TYPES.has(rec.outputType)).toBe(true);
        expect(typeof rec.confidence).toBe("number");
        expect(Array.isArray(rec.uncertainWords)).toBe(true);
        expect(typeof rec.interpretationNotes).toBe("string");
        expect(typeof rec.generationMethod).toBe("string");
        if (rec.outputType === "UNRECOVERABLE") {
          expect(rec.teluguSemanticMeaning).toBe("");
        } else {
          expect(rec.teluguSemanticMeaning.trim().length).toBeGreaterThan(0);
          expect(hasProhibitedFiller(rec.teluguSemanticMeaning)).toBe(false);
          expect(rec.teluguSemanticMeaning).not.toContain("గురించిన ప్రస్తావన ఉంది");
          expect(rec.teluguSemanticMeaning).not.toMatch(/(నును|నిను|నిని|తోతో|లోనును|కును|కిను|లోతో|నుతో\s)/);
          expect(rec.teluguSemanticMeaning).toMatch(/[\u0C00-\u0C7F]/);
          expect(rec.teluguSemanticMeaning).not.toMatch(/[A-Za-z]/);
        }
      }
    }
    expect(sumRecords).toBe(22681);

    const evalReport = JSON.parse(fs.readFileSync(evalPath, "utf-8"));
    expect(evalReport.evaluatedSampleCount).toBeGreaterThanOrEqual(500);
    const kandas = new Set(evalReport.samples.map((s: { kandaName: string }) => s.kandaName));
    expect(kandas.size).toBe(7);
  });

  it("integrates dataset-store cleanly for exact coordinates and satisfies 1.1.2 and 1.1.4 quality checks", () => {
    const hit112 = getOfflineTeluguSemanticMeaning(1, 1, 2);
    expect(hit112).not.toBeNull();
    expect(hit112?.teluguSemanticMeaning).toContain("సద్గుణవంతుడు");
    expect(hit112?.teluguSemanticMeaning).toContain("పరాక్రమవంతుడు");
    expect(hit112?.teluguSemanticMeaning).toContain("ధర్మజ్ఞుడు");
    expect(hit112?.teluguSemanticMeaning).toContain("కృతజ్ఞత కలవాడు");
    expect(hit112?.teluguSemanticMeaning).toContain("సత్యం పలికేవాడు");
    expect(hit112?.teluguSemanticMeaning).toContain("దృఢమైన సంకల్పం కలవాడు");

    const hit114 = getOfflineTeluguSemanticMeaning(1, 1, 4);
    expect(hit114).not.toBeNull();
    expect(hit114?.teluguSemanticMeaning).toContain("వాల్మీకి మహర్షి నారద మహర్షితో");
    expect(hit114?.teluguSemanticMeaning).not.toContain("దేవతలు నారద మహర్షితో");
    expect(hit114?.teluguSemanticMeaning).toContain("ఆత్మస్థైర్యం కలవాడు");
    expect(hit114?.teluguSemanticMeaning).toContain("కోపాన్ని జయించినవాడు");
    expect(hit114?.teluguSemanticMeaning).toContain("తేజస్సు కలవాడు");
    expect(hit114?.teluguSemanticMeaning).toContain("అసూయ లేనివాడు");
    expect(hit114?.teluguSemanticMeaning).toContain("భయపడతారు");

    const hit118 = getOfflineTeluguSemanticMeaning(1, 1, 8);
    expect(hit118).not.toBeNull();
    expect(hit118?.teluguSemanticMeaning).toContain("ఇక్ష్వాకు వంశంలో జన్మించిన శ్రీరాముడు");
    expect(hit118?.teluguSemanticMeaning).toContain("ఇంద్రియ నిగ్రహం కలవాడు");

    const finalReportPath = path.join(process.cwd(), "reports", "final_phase_quality_report.json");
    expect(fs.existsSync(finalReportPath)).toBe(true);
    const finalReport = JSON.parse(fs.readFileSync(finalReportPath, "utf-8"));
    expect(finalReport.sampled700Count).toBe(700);
    expect(finalReport.prohibitedFillerCount).toBe(0);

    const hit715 = getOfflineTeluguSemanticMeaning(7, 1, 5);
    expect(hit715).not.toBeNull();
    expect(hit715?.teluguSemanticMeaning).toContain("వసిష్ఠ మహర్షి");
    expect(hit715?.teluguSemanticMeaning).toContain("సప్తర్షులు");

    const hit = getOfflineTeluguSemanticMeaning(5, 15, 54);
    expect(hit).not.toBeNull();
    expect(hit?.teluguSemanticMeaning).toContain("హనుమంతుడు");

    const sargaMap = getSargaOfflineTeluguSemanticMeanings(5, 15);
    expect(sargaMap["5.15.54"]).toBeDefined();

    // Verify Sundara Kanda Sarga 1 & 2 return only genuine non-stub meanings
    const s51 = getSargaOfflineTeluguSemanticMeanings(5, 1);
    expect(Object.keys(s51).length).toBeGreaterThan(0);
    for (const rec of Object.values(s51)) {
      expect(rec.outputType).not.toBe("UNRECOVERABLE");
      expect(rec.teluguSemanticMeaning).not.toContain("గురించిన ప్రస్తావన ఉంది");
    }
    const s52 = getSargaOfflineTeluguSemanticMeanings(5, 2);
    expect(Object.keys(s52).length).toBeGreaterThan(0);
    for (const rec of Object.values(s52)) {
      expect(rec.outputType).not.toBe("UNRECOVERABLE");
      expect(rec.teluguSemanticMeaning).not.toContain("గురించిన ప్రస్తావన ఉంది");
    }

    // Verify Project-Wide Quality Repair reports
    const auditReport = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "project_wide_telugu_quality_audit.json"), "utf-8")
    );
    expect(auditReport.totalAudited).toBe(22681);
    const badReport = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "project_wide_bad_outputs.json"), "utf-8")
    );
    expect(badReport.totalBadRecords).toBeGreaterThan(0);
    const corrReport = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "project_wide_corrections.json"), "utf-8")
    );
    expect(Object.keys(corrReport.examplesPerKanda)).toHaveLength(7);
    for (const examples of Object.values(corrReport.examplesPerKanda) as Array<unknown[]>) {
      expect(examples.length).toBeGreaterThanOrEqual(20);
    }
    const finalMetrics = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "project_wide_final_metrics.json"), "utf-8")
    );
    expect(finalMetrics.totalShlokas).toBe(22681);
    expect(finalMetrics.postAuditTotals.INCORRECT).toBe(0);
    expect(finalMetrics.postAuditTotals.DUPLICATE_OR_GENERIC).toBe(0);

    // Verify ShlokaDetailClient renders Meaning / Explanation section with Telugu toggle
    const detailClientSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "ShlokaDetailClient.tsx"),
      "utf-8"
    );
    expect(detailClientSrc).toContain('data-testid="shloka-source-explanation-section"');
    expect(detailClientSrc).toContain('data-testid="explanation-lang-btn-te"');
    expect(detailClientSrc).toContain("తెలుగు");
  });
});
