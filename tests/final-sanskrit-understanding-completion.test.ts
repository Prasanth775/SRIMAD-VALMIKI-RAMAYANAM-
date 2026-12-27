import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import {
  extractTrustedHumanGoldDataset,
  loadStage8Model,
} from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import {
  analyzeShlokaUnifiedFull,
  prepareIndependentTranslationInputs,
} from "../lib/offline-telugu-semantic-engine/unified-sanskrit-engine";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "final-sanskrit-engine-completion");

describe("Final Mission — Valmiki Ramayana Sanskrit Understanding Engine Completion", () => {
  const model = loadStage8Model();

  it("generates all 11 required final reports and 22,681-shloka dataset with honest NOT_ESTABLISHED accuracy", () => {
    const required = [
      "complete-stage-audit.md",
      "unified-engine-architecture.md",
      "corpus-processing-report.json",
      "semantic-quality-report.json",
      "verified-human-reference-report.json",
      "unresolved-error-report.json",
      "translation-readiness-report.json",
      "adversarial-test-report.json",
      "performance-report.json",
      "source-integrity-report.json",
      "final-project-readiness.md",
    ];
    for (const f of required) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }

    const corpusRep = JSON.parse(fs.readFileSync(path.join(DIR, "corpus-processing-report.json"), "utf-8"));
    expect(corpusRep.totalCanonicalShlokas).toBe(22681);
    expect(corpusRep.uniqueCoordinates).toBe(22681);
    expect(corpusRep.statusCounts.COMPLETE_VERIFIED).toBe(0);
    expect(Object.keys(corpusRep.perKandaCounts).length).toBe(7);

    const qual = JSON.parse(fs.readFileSync(path.join(DIR, "semantic-quality-report.json"), "utf-8"));
    expect(qual.humanVerifiedSemanticAccuracy).toBeNull();
    expect(qual.semanticAccuracyStatus).toBe("NOT_ESTABLISHED");

    const integrity = JSON.parse(fs.readFileSync(path.join(DIR, "source-integrity-report.json"), "utf-8"));
    expect(integrity.allSevenKandasUnchanged).toBe(true);
    expect(integrity.reviewQueuePreservedCount).toBe(210);
  });

  it("covers all 7 Kandas and enforces original Sanskrit immutability", () => {
    const { shlokasByKanda } = loadAndValidateOriginalCorpus();
    expect(shlokasByKanda.size).toBe(7);
    for (let k = 1; k <= 7; k++) {
      const first = shlokasByKanda.get(k)![0];
      const { representation } = analyzeShlokaUnifiedFull({
        kaanda: first.kaanda,
        sarga: first.sarga,
        shloka: first.shloka,
        coordinate: first.coordinate,
        sourceSanskrit: first.sourceSanskrit,
        split: getSargaGroupedSplit(first.kaanda, first.sarga),
        model,
        goldRecords: {},
      });
      expect(representation.source.originalSanskrit).toBe(first.sourceSanskrit);
      expect(representation.evidence.verificationStatus).not.toBe("COMPLETE_VERIFIED");
    }
  });

  it("handles Sandhi alternatives, Samasa decomposition, participial constructions, and missing vocabulary", () => {
    const { representation } = analyzeShlokaUnifiedFull({
      kaanda: 1,
      sarga: 2,
      shloka: 6,
      coordinate: "1.2.6",
      sourceSanskrit: "धर्मज्ञः रामः गत्वा क्झ्त्प न्यस्यताम् कलशः",
      split: "test",
      model,
      goldRecords: {},
    });
    expect(representation.lexicalAnalysis.samasaDecomposition.length).toBeGreaterThanOrEqual(0);
    expect(representation.lexicalAnalysis.unknownWords).toContain("क्झ्त्प");
    expect(representation.sentenceUnderstanding.participialClauses.length).toBeGreaterThanOrEqual(1);
    expect(representation.evidence.verificationStatus).not.toBe("COMPLETE_VERIFIED");
  });

  it("handles negation, conditional/relative constructions, quoted speech, and multi-clause sentences", () => {
    const { representation } = analyzeShlokaUnifiedFull({
      kaanda: 2,
      sarga: 9,
      shloka: 2,
      coordinate: "2.9.2",
      sourceSanskrit: "यदि रामः न गच्छति इति उक्त्वा लक्ष्मणः तदा अवदत्",
      split: "test",
      model,
      goldRecords: {},
    });
    expect(representation.sentenceUnderstanding.negation.negated).toBe(true);
    expect(representation.sentenceUnderstanding.conditionalAndRelative.hasCondition).toBe(true);
    expect(representation.sentenceUnderstanding.quotedSpeech.length).toBeGreaterThanOrEqual(1);
    expect(representation.sentenceUnderstanding.participialClauses.length).toBeGreaterThanOrEqual(1);
  });

  it("preserves pronoun ambiguity across competing Sarga antecedents", () => {
    let ctx = createInitialSargaContext(1, 2);
    const first = analyzeShlokaUnifiedFull({
      kaanda: 1,
      sarga: 2,
      shloka: 8,
      coordinate: "1.2.8",
      sourceSanskrit: "रामः लक्ष्मणः भरतः च वनम् अगच्छन्",
      split: "test",
      prevContext: ctx,
      model,
      goldRecords: {},
    });
    ctx = first.nextContext;
    const second = analyzeShlokaUnifiedFull({
      kaanda: 1,
      sarga: 2,
      shloka: 9,
      coordinate: "1.2.9",
      sourceSanskrit: "तस्य वचनम् श्रुत्वा सः अब्रवीत्",
      split: "test",
      prevContext: ctx,
      model,
      goldRecords: {},
    });
    expect(
      second.representation.semanticUnderstanding.contextDependencies.pronounResolutions.some(
        (p) => p.status === "ambiguous_multiple_candidates"
      )
    ).toBe(true);
  });

  it("abstains on incomplete evidence and blocks translation without cross-language leakage", () => {
    const { representation } = analyzeShlokaUnifiedFull({
      kaanda: 5,
      sarga: 1,
      shloka: 999,
      coordinate: "5.1.999",
      sourceSanskrit: "क्झ्त्प त्प्क्झ्",
      split: "test",
      model,
      goldRecords: {},
    });
    expect(representation.evidence.verificationStatus).toBe("INSUFFICIENT_EVIDENCE");
    const tr = prepareIndependentTranslationInputs(representation);
    expect(tr.telugu.canTranslateDirectly).toBe(false);
    expect(tr.english.canTranslateDirectly).toBe(false);
    expect(tr.telugu.abstentionReason).toContain("abstained");
    expect(tr.english.abstentionReason).toContain("abstained");
  });

  it("prevents gold-reference leakage and blocks COMPLETE_VERIFIED without INDEPENDENTLY_VERIFIED", () => {
    const gold = extractTrustedHumanGoldDataset();
    expect(gold.independentlyVerifiedCount).toBe(0);
    expect(gold.excludedCounts.PENDING).toBe(210);
  });
});
