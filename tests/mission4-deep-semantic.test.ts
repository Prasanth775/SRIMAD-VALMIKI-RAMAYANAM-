import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { reconstructSargaCompositionalMeanings, reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 4: Contextual Lexical Selection, Predicate-Argument Structure & Enriched Graph", () => {
  it("constructs complete PredicateArgumentStructure and enriched SemanticGraph for 1.1.16", () => {
    const k1 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", "1_balakanda.json"), "utf-8")) as any[];
    const s1 = k1.filter((r) => r.sarg === 1 && r.shloka <= 16).map((r) => ({
      kaanda: 1, sarga: 1, shloka: r.shloka, coordinate: `1.1.${r.shloka}`, sourceSanskrit: r.text,
    }));
    const r16 = reconstructSargaCompositionalMeanings({ shlokas: s1 }).find((r) => r.coordinate === "1.1.16")!;

    expect(r16.predicateArgumentStructure.voice).toBe("passive");
    expect(r16.predicateArgumentStructure.tenseAspect).toBe("past_participle");
    expect(r16.predicateArgumentStructure.agent?.sanskrit).toBe("सद्भिः");
    expect(r16.predicateArgumentStructure.experiencerOrTheme?.sanskrit).toBe("रामो");
    expect(r16.predicateArgumentStructure.experiencerOrTheme?.provenance).toContain("sarga_context");
    expect(r16.predicateArgumentStructure.negationScope).toEqual({ negated: false, negator: null, scope: "none" });
    expect(r16.semanticGraph.edges.every((e) => Boolean(e.semanticInterpretation) && Boolean(e.provenance))).toBe(true);
    expect(r16.wordMeanings.every((w) => Array.isArray(w.alternativeMeanings.en) && Boolean(w.selectionReason))).toBe(true);
  });

  it("represents 6.1.2 negationScope as subordinate_clause (not main_predicate) and 7.1.1 as active past_perfect", () => {
    const k6 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", "6_yudhhakanda.json"), "utf-8")) as any[];
    const s612 = k6.find((r) => r.sarg === 1 && r.shloka === 2)!;
    const r612 = reconstructCompositionalShlokaMeaning({ kaanda: 6, sarga: 1, shloka: 2, coordinate: "6.1.2", sourceSanskrit: s612.text });
    expect(r612.predicateArgumentStructure.negationScope).toEqual({ negated: false, negator: null, scope: "subordinate_clause" });
    expect(r612.predicateArgumentStructure.voice).toBe("passive");
    expect(r612.predicateArgumentStructure.agent?.sanskrit).toBe("हनुमता");

    const k7 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", "7_uttarakanda.json"), "utf-8")) as any[];
    const s711 = k7.find((r) => r.sarg === 1 && r.shloka === 1)!;
    const r711 = reconstructCompositionalShlokaMeaning({ kaanda: 7, sarga: 1, shloka: 1, coordinate: "7.1.1", sourceSanskrit: s711.text });
    expect(r711.predicateArgumentStructure.voice).toBe("active");
    expect(r711.predicateArgumentStructure.tenseAspect).toBe("past_perfect");
    expect(r711.predicateArgumentStructure.agent?.sanskrit).toBe("ऋषयः");
    expect(r711.predicateArgumentStructure.infinitiveComplement?.sanskrit).toBe("प्रतिनन्दितुम्");
  });
});
