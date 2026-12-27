import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry } from "../lib/corpus/mission62-flexible-match-engine";
import {
  composeStoryConnectedTelugu,
  extractLayerAMeaning,
  extractLayerBStoryContext,
  extractLayerCConversationContext,
} from "../lib/corpus/mission63-story-context-engine";
import {
  buildRamayanaStoryGraph,
  type ShlokaInputRecord,
} from "../lib/corpus/mission63-story-graph";

const ROOT = process.cwd();

describe("Mission 63 — Story-Connected Semantic Intelligence Engine", () => {
  it("builds a traceable Sarga story graph and composes 4-layer story-connected Telugu without hallucinated characters", () => {
    const registry = buildUnifiedKnowledgeRegistry(ROOT);
    const sampleRecords: ShlokaInputRecord[] = [
      {
        coordinate: "4.11.2",
        kanda: 4,
        kandaName: "Kishkindha Kanda",
        sarga: 11,
        shloka: 2,
        uploadedSanskrit: "सुग्रीव उवाच",
        englishExplanation: "Sugriva spoke to Rama about Vali in Kishkindha.",
      },
      {
        coordinate: "4.11.3",
        kanda: 4,
        kandaName: "Kishkindha Kanda",
        sarga: 11,
        shloka: 3,
        uploadedSanskrit:
          "वालिनः पौरुषं यत्तद्यच्च वीर्यं धृतिश्च या। तन्ममैकमनाश्श्रुत्वा विधत्स्व यदनन्तरम्4.11.3।।",
        englishExplanation:
          "Listen with single-minded attention as I tell of Vali's manliness, valour and fortitude, and then do what should be done thereafter.",
      },
    ];

    const graph = buildRamayanaStoryGraph(sampleRecords);
    expect(graph.sargas.size).toBe(1);
    expect(graph.coordToPrev.get("4.11.3")).toBe("4.11.2");
    expect(graph.coordToDialogue.has("4.11.2")).toBe(true);

    const layerA = extractLayerAMeaning(
      sampleRecords[1].uploadedSanskrit,
      sampleRecords[1].englishExplanation,
      registry
    );
    expect(layerA.characters).toContain("Vali");

    const layerB = extractLayerBStoryContext(sampleRecords[1], graph);
    expect(layerB.prevCoord).toBe("4.11.2");
    expect(layerB.storySentenceTe).toBeTruthy();

    const layerC = extractLayerCConversationContext(sampleRecords[1], graph);
    expect(layerC.isDialogue).toBe(true);

    const composed = composeStoryConnectedTelugu(sampleRecords[1], graph, registry);
    expect(composed.verification.valid).toBe(true);
    expect(composed.teluguExplanation).toContain("వాలి");
    expect(composed.teluguExplanation).not.toContain("రావణ");
  });

  it("generates all required Mission 63 reports, validates >= 100 diverse shlokas across 7 Kandas, and preserves 242 human-verified records", () => {
    const required = [
      "reports/semantic-learning/mission63-story-quality-audit.json",
      "reports/semantic-learning/mission63-story-connections.json",
      "reports/semantic-learning/mission63-before-after-report.md",
      "reports/semantic-learning/mission63-final-report.md",
    ];
    for (const rel of required) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }

    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission63-story-quality-audit.json"), "utf8")
    );
    expect(audit.totalRecords).toBe(23291);
    expect(audit.sargaNodesBuilt).toBe(648);
    expect(audit.humanVerifiedPreserved).toBe(242);
    expect(audit.diverseValidation.totalTested).toBeGreaterThanOrEqual(100);
    expect(audit.diverseValidation.kandasCovered).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
