import { describe, expect, it } from "vitest";
import {
  reconstructCompositionalShlokaMeaning,
  reconstructSargaCompositionalMeanings,
} from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 5: General Compositional Semantic Pipeline (Anti-Hardcoding Proof)", () => {
  it("handles unseen -भिः instrumental plural and simile without any 1.1.16 tokens", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 1,
      sarga: 99,
      shloka: 1,
      coordinate: "1.99.1",
      sourceSanskrit: "रामः मुनिभिः चन्द्र इव ताराभिः पश्यति",
    });
    const munibhih = res.wordMeanings.find((w) => w.word === "मुनिभिः");
    const tarabhih = res.wordMeanings.find((w) => w.word === "ताराभिः");
    expect(munibhih?.vibhakti).toBe(3);
    expect(munibhih?.number).toBe("plural");
    expect(tarabhih?.vibhakti).toBe(3);
    expect(tarabhih?.number).toBe("plural");
    expect(res.proposition.subject.sanskrit).toBe("रामः");
    expect(res.proposition.predicate.sanskrit).toBe("पश्यति");
    expect(res.humanVerified).toBe(false);
  });

  it("refuses COMPLETE_SUPPORTED when unseen tokens are unresolved and reports propositionEvidence honestly", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 1,
      sarga: 99,
      shloka: 2,
      coordinate: "1.99.2",
      sourceSanskrit: "रामः अज्ञातपदेन गच्छति",
    });
    expect(res.unresolvedWords).toContain("अज्ञातपदेन");
    expect(res.englishStatus).toBe("PARTIAL_SUPPORTED");
    expect(res.teluguStatus).toBe("PARTIAL_SUPPORTED");
    expect(res.propositionEvidence.mainProposition.resolved).toBe(false);
    expect(res.propositionEvidence.mainProposition.unresolvedReasons.length).toBeGreaterThan(0);
  });

  it("carries Sarga context across arbitrary coordinates for participial predicates", () => {
    const results = reconstructSargaCompositionalMeanings({
      shlokas: [
        { kaanda: 2, sarga: 99, shloka: 1, coordinate: "2.99.1", sourceSanskrit: "रामः वनम् गच्छति" },
        { kaanda: 2, sarga: 99, shloka: 2, coordinate: "2.99.2", sourceSanskrit: "सर्वदा मुनिभिः अभिगतः" },
      ],
    });
    const r2 = results[1];
    expect(r2.proposition.contextDerivedSubject?.sanskrit).toBe("रामः");
    expect(r2.proposition.contextDerivedSubject?.sourceCoordinate).toBe("2.99.1");
    expect(r2.propositionEvidence.mainProposition.evidenceSources).toContain("sarga_context");
  });
});
