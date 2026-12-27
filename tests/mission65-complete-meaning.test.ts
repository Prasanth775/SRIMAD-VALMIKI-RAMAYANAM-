import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { auditRecordHallucinations } from "../lib/corpus/mission65-hallucination-audit";
import { auditMeaningCompleteness } from "../lib/corpus/mission65-meaning-completeness";
import { extractFullPropositions } from "../lib/corpus/mission65-proposition-engine";
import { evaluateSemanticPrecision } from "../lib/corpus/mission65-semantic-precision";

const ROOT = process.cwd();

describe("Mission 65 — Advanced Complete Meaning & Telugu Understanding Engine", () => {
  it("preserves SEMANTIC precision when a faithful explanation is enriched with grounded story context", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const rec: ShlokaInputRecord = {
      coordinate: "4.11.3",
      kanda: 4,
      kandaName: "Kishkindha Kanda",
      sarga: 11,
      shloka: 3,
      uploadedSanskrit:
        "वालिनः पौरुषं यत्तद्यच्च वीर्यं धृतिश्च या। तन्ममैकमनाश्श्रुत्वा विधत्स्व यदनन्तरम्4.11.3।।",
      englishExplanation:
        "Listen with single-minded attention as I tell of Vali's manliness, valour and fortitude, and then do what should be done thereafter.",
      matchType: "THEMATIC",
    };
    const graph = buildRamayanaStoryGraph([rec]);
    const props = extractFullPropositions(rec, graph, registry);
    expect(props.characters).toContain("Vali");
    expect(props.hasConditionOrRequest).toBe(true);

    const enrichedTe =
      "ఈ శ్లోకంలో వాలి గురించిన ప్రస్తావన ఉంది. వాలి యొక్క పౌరుషం, వీర్యం మరియు ధైర్యం గురించి ఏకాగ్రమైన మనస్సుతో శ్రద్ధగా వినండి. కిష్కింధాకాండలోని ఈ సర్గలో వాలి బలపరాక్రమాల వృత్తాంతం కొనసాగుతోంది.";

    const prec = evaluateSemanticPrecision(rec, enrichedTe, props, registry);
    expect(prec.verification.valid).toBe(true);
    expect(prec.precisionCategory).toBe("CONTEXTUALLY_SUPPORTED_SEMANTIC");
    expect(prec.matchType).toBe("SEMANTIC");
  });

  it("detects hallucinated characters and negation omissions accurately", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const rec: ShlokaInputRecord = {
      coordinate: "4.11.76",
      kanda: 4,
      kandaName: "Kishkindha Kanda",
      sarga: 11,
      shloka: 76,
      uploadedSanskrit:
        "तमजय्यमधृष्यं च वानरेन्द्रममर्षणम्। विचिन्तयन्न मुञ्चामि ऋश्यमूकमहन्विमम्4.11.76।।",
      englishExplanation:
        "'Thinking that this indignant, invincible lord of the monkeys, cannot be overpowered, I have not stepped out of Rishyamuka.",
      teluguExplanation:
        "రావణుడు ఋష్యమూక పర్వతం వద్దకు వెళ్ళాడు.",
      matchType: "THEMATIC",
    };
    const graph = buildRamayanaStoryGraph([rec]);
    const props = extractFullPropositions(rec, graph, registry);
    const hall = auditRecordHallucinations(rec, props, registry);
    expect(hall.flagged).toBe(true);
    expect(hall.hallucinatedCharacters).toContain("Ravana");

    const comp = auditMeaningCompleteness(rec, props, registry);
    expect(comp.missingPropositions).toContain("CORE_MEANING");
  });

  it("validates 4.11.3, 4.11.76, >= 200 diverse shlokas, all Mission 65 reports, 242 human-verified records, and 23,291 total count", () => {
    const required = [
      "reports/semantic-learning/mission65-quality-report.json",
      "reports/semantic-learning/mission65-pending-recovery.json",
      "reports/semantic-learning/mission65-before-after-samples.md",
      "reports/semantic-learning/mission65-final-report.md",
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const report = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission65-quality-report.json"), "utf8")
    );
    expect(report.totalAudited).toBe(23291);
    expect(report.humanVerifiedPreserved).toBe(242);
    expect(report.exactPreserved).toBe(4);
    expect(report.diverse200Validation.totalTested).toBeGreaterThanOrEqual(200);
    expect(report.diverse200Validation.kandasCovered).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(authoring.records["4.11.3"].teluguExplanation).toMatch(/వాలి|వాలీ/);
    expect(authoring.records["4.11.3"].teluguExplanation).not.toContain("రావణ");
    expect(authoring.records["4.11.76"].teluguExplanation).toMatch(/ఋష్యమూక|ఋషముక/);
    expect(authoring.records["4.11.76"].teluguExplanation).not.toContain("ముహూర్తంలో");
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);
  });
});
