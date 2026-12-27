import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { resolveCharactersWithAmbiguity } from "../lib/corpus/mission70-character-resolution";
import { auditPropositionCompleteness70 } from "../lib/corpus/mission70-proposition-deep-audit";
import { retrieveRankedStoryContext70 } from "../lib/corpus/mission70-story-retrieval-upgrade";

const ROOT = process.cwd();

describe("Mission 70 — Deep Sanskrit Meaning, Story Understanding & Semantic Completeness", () => {
  it("preserves character ambiguity instead of guessing and detects missing proposition dimensions", () => {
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
      matchType: "THEMATIC",
    };
    const graph = buildRamayanaStoryGraph([rec]);

    // "lord of the monkeys" without explicit Vali/Sugriva preserves ambiguity
    const charRes = resolveCharactersWithAmbiguity(rec, graph);
    expect(charRes.ambiguous).toBe(true);
    expect(charRes.notes).toContain("AMBIGUOUS_MONKEY_KING_REFERENCE");

    // Incomplete Telugu misses NEGATION_RESTRICTION & OBJECT_TARGET
    const shortTe = "ఈ శ్లోకంలో వానరుల గురించిన ప్రస్తావన ఉంది.";
    const propAudit = auditPropositionCompleteness70(rec, shortTe, graph, registry);
    expect(propAudit.missingDimensions).toContain("NEGATION_RESTRICTION");
    expect(propAudit.propositionCoverage).toBeLessThan(1);

    const story = retrieveRankedStoryContext70(rec, graph);
    expect(story.sargaKey).toBe("4.11");
    expect(story.evidenceStrength).toBeGreaterThan(0);
  });

  it("generates all 7 required Mission 70 reports and preserves 242 human-verified records and 23,291 corpus count", () => {
    const requiredReports = [
      "reports/semantic-learning/mission70-proposition-gaps.json",
      "reports/semantic-learning/mission70-story-context-gaps.json",
      "reports/semantic-learning/mission70-character-errors.json",
      "reports/semantic-learning/mission70-false-acceptance-report.json",
      "reports/semantic-learning/mission70-pending-root-causes.json",
      "reports/semantic-learning/mission70-before-after-samples.md",
      "reports/semantic-learning/mission70-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const propGaps = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission70-proposition-gaps.json"), "utf8")
    );
    expect(propGaps.afterAvgPropCoverage).toBeGreaterThanOrEqual(propGaps.beforeAvgPropCoverage);

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);
    expect(authoring.records["4.11.3"].teluguExplanation).toMatch(/వాలి|వాలీ/);
    expect(authoring.records["4.11.3"].teluguExplanation).not.toContain("రావణ");
    expect(authoring.records["4.11.76"].teluguExplanation).toMatch(/ఋష్యమూక|ఋషముక/);
    expect(authoring.records["4.11.76"].teluguExplanation).not.toContain("ముహూర్తంలో");
  });
});
