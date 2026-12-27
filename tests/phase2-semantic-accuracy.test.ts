import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import { classifySemanticErrors } from "../lib/offline-telugu-semantic-engine/semantic-error-classifier";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";

const ROOT = process.cwd();

describe("Phase 2 — Semantic Accuracy & Error Classifier", () => {
  it("does not assign inanimate speech noun वचः as subject on 1.1.6", () => {
    const { graph } = buildInspectableSemanticGraph({
      coordinate: "1.1.6",
      sourceSanskrit:
        "श्रुत्वा च एतत् त्रिलोकज्ञो वाल्मीकेः नारदो वचः ।श्रूयताम् इति च आमंत्र्य प्रहृष्टो वाक्यम् अब्रवीत् ॥१-१-६॥",
    });
    expect(graph.subject.sanskrit).not.toBe("वचः");
  });

  it("does not assign simile standard समुद्र as subject on 1.1.16", () => {
    const { graph } = buildInspectableSemanticGraph({
      coordinate: "1.1.16",
      sourceSanskrit:
        "सर्वदा अभिगतः सद्भिः समुद्र इव सिन्धुभिः ।अर्यः सर्वसमः च एव सदैव प्रिय दर्शनः ॥१-१-१६॥",
    });
    expect(graph.subject.sanskrit).not.toBe("समुद्र");
  });

  it("detects unnatural phrasing and missing negation in semantic error classifier", () => {
    const { graph } = buildInspectableSemanticGraph({
      coordinate: "1.1.2",
      sourceSanskrit: "न किंचित् अपि जानामि",
    });
    const guide = buildTeacherShlokaGuide({
      coordinate: "1.1.2",
      sourceSanskrit: "न किंचित् अपि जानामि",
    });
    const { teluguErrors, englishErrors } = classifySemanticErrors({
      coordinate: "1.1.2",
      graph,
      guide,
      teluguMeaning: "విషయం పేర్కొనబడ్డాయి.",
      englishMeaning: "In the world (locative of loka).",
    });
    expect(teluguErrors.some((e) => e.code === "UNNATURAL_TELUGU")).toBe(true);
    expect(teluguErrors.some((e) => e.code === "WRONG_NEGATION")).toBe(true);
    expect(englishErrors.some((e) => e.code === "UNNATURAL_ENGLISH")).toBe(true);
    expect(englishErrors.some((e) => e.code === "WRONG_NEGATION")).toBe(true);
  });

  it("records benchmark improvement report across 245 shlokas", () => {
    const bench = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "semantic-accuracy", "phase2_benchmark_comparison.json"), "utf-8")
    );
    expect(bench.benchmarkCount).toBe(245);
    expect(bench.teluguErrors.newCounts.UNNATURAL_TELUGU).toBeLessThanOrEqual(35);
    expect(bench.englishErrors.newCounts.UNNATURAL_ENGLISH).toBeLessThanOrEqual(5);
  });
});
