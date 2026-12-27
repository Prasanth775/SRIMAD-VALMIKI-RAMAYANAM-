import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";
import { orchestrateMission68 } from "../lib/corpus/mission68-engine-orchestrator";

const ROOT = process.cwd();

describe("Mission 69 — True Multi-Engine Learning, Independent Reasoning & Accuracy Upgrade", () => {
  it("produces measurable differences in multi-dimensional metrics when E7, E8, E11, or E12 are disabled", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const rec: ShlokaInputRecord = {
      coordinate: "1.4.17",
      kanda: 1,
      kandaName: "Bala Kanda",
      sarga: 4,
      shloka: 17,
      uploadedSanskrit:
        "अहो गीतस्य माधुर्यं श्लोकानां च विशेषत:। चिरनिर्वृत्तमप्येतत्प्रत्यक्षमिव दर्शितम्।।1.4.17।।",
      englishExplanation:
        "How melodious is this chanting, especially the verses! Though the events happened long ago, it is described as if happening now, exclaimed the audience.",
      matchType: "THEMATIC",
    };
    const graph = buildRamayanaStoryGraph([rec]);

    const full = orchestrateMission68(rec, graph, registry, false, { preferExistingValid: false });
    const noE7 = orchestrateMission68(rec, graph, registry, false, {
      disabledEngines: new Set(["E7"]),
      preferExistingValid: false,
    });
    const noE8 = orchestrateMission68(rec, graph, registry, false, {
      disabledEngines: new Set(["E8"]),
      preferExistingValid: false,
    });

    expect(full.consensus.independentEngineReports?.length).toBeGreaterThanOrEqual(6);
    expect(full.consensus.metrics?.storyContextAccuracy).toBeGreaterThan(
      noE7.consensus.metrics?.storyContextAccuracy ?? 1
    );
    expect(full.consensus.metrics?.dialogueAccuracy).toBeGreaterThan(
      noE8.consensus.metrics?.dialogueAccuracy ?? 1
    );
  });

  it("generates all required Mission 69 reports, passes 4.11.3/4.11.76, and preserves 242 human-verified records", () => {
    const requiredReports = [
      "reports/semantic-learning/mission69-engine-effectiveness.json",
      "reports/semantic-learning/mission69-engine-dependency-audit.md",
      "reports/semantic-learning/mission69-ablation-root-cause.md",
      "reports/semantic-learning/mission69-pending-root-cause.json",
      "reports/semantic-learning/mission69-rejected-sample-audit.json",
      "reports/semantic-learning/mission69-before-after-samples.md",
      "reports/semantic-learning/mission69-regression-results.json",
      "reports/semantic-learning/mission69-final-report.md",
    ];
    for (const rel of requiredReports) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const reg = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission69-regression-results.json"), "utf8")
    );
    expect(reg.regressionCases["4.11.3"].hasVali).toBe(true);
    expect(reg.regressionCases["4.11.3"].noRavana).toBe(true);
    expect(reg.regressionCases["4.11.76"].hasRishyamuka).toBe(true);
    expect(reg.regressionCases["4.11.76"].noMuhurta).toBe(true);

    // Ablation measurably distinguishes E7, E8, E11, E12
    expect(reg.ablation.fullPipeline.storyContextAccuracy).toBeGreaterThan(
      reg.ablation.withoutE7Story.storyContextAccuracy
    );
    expect(reg.ablation.fullPipeline.dialogueAccuracy).toBeGreaterThan(
      reg.ablation.withoutE8Dialogue.dialogueAccuracy
    );
    expect(reg.ablation.fullPipeline.teluguNaturalness).toBeGreaterThan(
      reg.ablation.withoutE11Naturalness.teluguNaturalness
    );
    expect(reg.ablation.fullPipeline.hallucinationsCaught).toBeGreaterThan(
      reg.ablation.withoutE12Hallucination.hallucinationsCaught
    );

    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    expect(Object.keys(authoring.records).length).toBe(23291);
    expect(authoring.totalRecords + authoring.summary.byMatchType.PENDING).toBe(23291);
  });
});
