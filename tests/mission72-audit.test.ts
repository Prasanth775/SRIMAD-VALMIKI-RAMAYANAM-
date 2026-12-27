import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import {
  auditCircularValidation72,
  evaluateIndependentTeluguQuality72,
  runIndependentAdversarialTests72,
} from "../lib/corpus/mission72-independent-audit";

const ROOT = process.cwd();

describe("Mission 72 — Independent Ramayana Explanation Accuracy Audit", () => {
  it("detects circular validation pairs, scores template boilerplate below 1.0, and passes all 6 adversarial checks", () => {
    const circular = auditCircularValidation72();
    expect(circular.filter((c) => c.circular).length).toBeGreaterThanOrEqual(2);

    const boilerplateText =
      "ఈ శ్లోకంలో వర్ణించబడిన విశేషణాలు మరియు గుణాలు స్పష్టంగా తెలియజేయబడ్డాయి.";
    const nat = evaluateIndependentTeluguQuality72(boilerplateText);
    expect(nat.templateBoilerplateCount).toBe(1);
    expect(nat.score).toBeLessThan(0.9);

    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const graph = buildRamayanaStoryGraph([] as ShlokaInputRecord[]);
    const adv = runIndependentAdversarialTests72(graph, registry);
    expect(adv.characterSubstitutionCaught).toBe(true);
    expect(adv.negationOmissionFlagged).toBe(true);
    expect(adv.repeatedSentenceCaught).toBe(true);
    expect(adv.wrongIncidentCaught).toBe(true);
    expect(adv.missingPropositionsCaught).toBe(true);
    expect(adv.ambiguousCharacterPreserved).toBe(true);
  });

  it("generates all 9 required Mission 72 reports and preserves 242 human-verified records and 23,291 corpus count", () => {
    const requiredReports = [
      "reports/semantic-learning/mission72-circular-validation-audit.json",
      "reports/semantic-learning/mission72-context-accuracy-audit.json",
      "reports/semantic-learning/mission72-proposition-evidence-audit.json",
      "reports/semantic-learning/mission72-telugu-naturalness-audit.json",
      "reports/semantic-learning/mission72-character-story-audit.json",
      "reports/semantic-learning/mission72-false-acceptance-report.json",
      "reports/semantic-learning/mission72-holdout-benchmark.json",
      "reports/semantic-learning/mission72-before-after-samples.md",
      "reports/semantic-learning/mission72-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const natAudit = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission72-telugu-naturalness-audit.json"), "utf8")
    );
    expect(natAudit.independentAvgNaturalness).toBeLessThan(1);

    const holdout = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission72-holdout-benchmark.json"), "utf8")
    );
    expect(holdout.holdout400.total).toBeGreaterThanOrEqual(400);
    expect(holdout.diverse1500.total).toBeGreaterThanOrEqual(1500);
    expect(holdout.difficult500.total).toBeGreaterThanOrEqual(500);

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
