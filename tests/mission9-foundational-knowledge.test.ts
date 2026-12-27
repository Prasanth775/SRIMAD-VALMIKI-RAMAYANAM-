import { describe, expect, it } from "vitest";
import { analyzeSandhi } from "../lib/offline-telugu-semantic-engine/sandhi-analyzer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 9: General Sanskrit Foundational Knowledge Rules", () => {
  it("handles general sandhi splits (-च्, स्मिन्न, ामभि, त्स)", () => {
    expect(analyzeSandhi("एतच्").parts).toEqual(["एतत्"]);
    expect(analyzeSandhi("तस्मिन्नारदं").parts).toEqual(["तस्मिन्", "नारदं"]);
    expect(analyzeSandhi("चिन्तामभिसमापेदे").parts).toEqual(["चिन्ताम्", "अभिसमापेदे"]);
    expect(analyzeSandhi("उपारोहत्ससुग्रीवो").parts).toEqual(["उपारोहत्", "ससुग्रीवो"]);
  });

  it("recognizes -पतये (-इ stem dative v4) and excludes -अन्ते/-सन्ते locative nouns from tinganta_lat", () => {
    const dative = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("अधिपतये"))[0];
    expect(dative.bestMorph?.vibhakti).toBe(4);
    expect(dative.bestMorph?.rule).toBe("subanta_chaturthi_i_stem");

    const vasante = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("वसन्ते"))[0];
    expect(vasante.bestMorph?.pos).toBe("noun");
    expect(vasante.bestMorph?.vibhakti).toBe(7);
  });

  it("improves Mission 8 predicates (2.12.1 अभिसमापेदे, 6.30.1 प्रत्यवेदयन्) without shloka hardcoding", () => {
    const r2121 = reconstructCompositionalShlokaMeaning({
      kaanda: 2, sarga: 12, shloka: 1, coordinate: "2.12.1",
      sourceSanskrit: "ततः श्रुत्वा महाराजः कैकेय्या दारुणम् वचः ।चिन्तामभिसमापेदे मुहूर्तम् प्रतताप च ॥२-१२-१॥",
    });
    expect(r2121.proposition.predicate.sanskrit).toBe("अभिसमापेदे");
    expect(r2121.proposition.predicate.type).toBe("finite_verb");

    const r6301 = reconstructCompositionalShlokaMeaning({
      kaanda: 6, sarga: 30, shloka: 1, coordinate: "6.30.1",
      sourceSanskrit: "ततस्तमक्षोभ्य बलम् लंका अधिपतये चराः ।सुवेले राघवम् शैले निविष्टम् प्रत्यवेदयन् ॥६-३०-१॥।।",
    });
    expect(r6301.proposition.predicate.sanskrit).toBe("प्रत्यवेदयन्");
    expect(r6301.proposition.subject.sanskrit).toBe("चराः");
  });

  it("keeps humanVerified=false and preserves Mission 5 architecture", () => {
    const r = reconstructCompositionalShlokaMeaning({
      kaanda: 4, sarga: 12, shloka: 1, coordinate: "4.12.1",
      sourceSanskrit: "एतच् च वचनम् श्रुत्वा सुग्रीवस्य सुभाषितम् ।प्रत्ययार्थम् महातेजा रामो जग्राह कार्मुकम् ॥४-१२-१॥",
    });
    expect(r.humanVerified).toBe(false);
    expect(r.proposition.predicate.sanskrit).toBe("जग्राह");
    expect(r.englishMeaning).toContain("Rama seized the bow");
  });
});
