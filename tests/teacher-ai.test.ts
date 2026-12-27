import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";
import { getCoordinateSplit } from "../lib/offline-telugu-semantic-engine/expert-review-store";

const ROOT = process.cwd();

describe("Sanskrit Semantic Teacher AI", () => {
  it("constructs an inspectable semantic graph with alternative analyses, anvaya, and compounds", () => {
    const { graph } = buildInspectableSemanticGraph({
      coordinate: "1.1.1",
      sourceSanskrit:
        "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
    });
    expect(graph.tokens.length).toBeGreaterThan(5);
    expect(graph.anvayaOrder.length).toBeGreaterThan(3);
    expect(graph.subject.sanskrit).toBeTruthy();
    expect(graph.predicate.sanskrit).toBe("परिपप्रच्छ");
    expect(graph.tokens.some((t) => t.alternativeAnalyses.length >= 1)).toBe(true);
  });

  it("generates separated Teacher AI layers (A-E) without mixing commentary into direct meaning", () => {
    const guide = buildTeacherShlokaGuide({
      coordinate: "1.1.1",
      sourceSanskrit:
        "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
      bilingualRecord: {
        kaanda: 1,
        sarga: 1,
        shloka: 1,
        coordinate: "1.1.1",
        sourceSanskrit:
          "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
        englishMeaning:
          "Sage Valmiki, devoted to asceticism and sacred study, inquired of Narada, the foremost of eloquent sages and preeminent among ascetics.",
        englishOutputType: "EXACT_SEMANTIC",
        englishStatus: "HIGH_CONFIDENCE",
        englishConfidence: 0.96,
        teluguMeaning:
          "తపస్సు మరియు వేదాధ్యయనమునందు నిరంతరము నిమగ్నుడైన వాల్మీకి మహర్షి, వాగ్విదులలో శ్రేష్ఠుడైన నారద మునీంద్రుని ప్రశ్నించెను.",
        teluguOutputType: "EXACT_SEMANTIC",
        teluguStatus: "HIGH_CONFIDENCE",
        teluguConfidence: 0.96,
        uncertainWords: [],
        semanticEvidence: [],
        grammarEvidence: [],
        contextReferences: [],
      },
    });
    expect(guide.directMeaningEn).toContain("Sage Valmiki");
    expect(guide.difficultPhrases.length).toBeGreaterThan(0);
    expect(guide.anvayaAndGrammar.anvayaReadable.length).toBeGreaterThan(0);
    expect(guide.teacherExplanationEn.length).toBeGreaterThan(20);
    expect(guide.lifeLessonEn).toBeTruthy();
  });

  it("assigns deterministic train/validation/test splits by coordinate", () => {
    expect(getCoordinateSplit("1.1.1")).toBe(getCoordinateSplit("1.1.1"));
    const splits = new Set<string>();
    for (let i = 1; i <= 100; i++) splits.add(getCoordinateSplit(`1.1.${i}`));
    expect(splits.has("train")).toBe(true);
    expect(splits.has("validation")).toBe(true);
    expect(splits.has("test")).toBe(true);
  });

  it("audits >= 200 examples across all 7 Kandas", () => {
    const audit = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "teacher-ai", "teacher_ai_200_audit.json"), "utf-8")
    );
    expect(audit.count).toBeGreaterThanOrEqual(200);
    const kandas = new Set(audit.examples.map((e: { kandaName: string }) => e.kandaName));
    expect(kandas.size).toBe(7);
  });
});
