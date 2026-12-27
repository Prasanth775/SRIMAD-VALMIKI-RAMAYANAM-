import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeSandhi } from "../lib/offline-telugu-semantic-engine/sandhi-analyzer";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 7: General Linguistic Fixes & Mission 5 Preservation", () => {
  it("recognizes -उषसि/-मनसि locative nouns as vibhakti 7 (not 2nd-person verbs)", () => {
    const toks = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("प्रत्युषसि मनसि सरसि"));
    for (const t of toks) {
      expect(t.bestMorph?.pos).toBe("noun");
      expect(t.bestMorph?.vibhakti).toBe(7);
    }
  });

  it("does not match 2-char interrogative slice 'को' on 'कोसलो' or 'राम' inside 'निष्क्रामति'", () => {
    const kosalo = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("कोसलो"))[0];
    expect(kosalo.enMeaning).not.toBe("who");
    expect(kosalo.teMeaning).not.toBe("ఎవరు");

    const nishkramati = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("निष्क्रामति"))[0];
    expect(nishkramati.enMeaning).not.toBe("Rama");
    expect(nishkramati.teMeaning).not.toBe("శ్రీరాముడు");
  });

  it("splits -ेव simile sandhi (दिग्धविद्धेव -> दिग्धविद्धा + इव) and inflects Telugu -ి stems with -ని", () => {
    const sd = analyzeSandhi("दिग्धविद्धेव");
    expect(sd.sandhiType).toBe("vowel");
    expect(sd.parts).toEqual(["दिग्धविद्धा", "इव"]);

    const janakim = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("जानकीम्"))[0];
    expect(janakim.teMeaning).toBe("జానకీదేవిని");
  });

  it("fixes 2.20.1 (no spurious Rama, resolves जज्ञे) and 4.5.1 (resolves आचचक्षे)", () => {
    const k2 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", "2_ayodhyakanda.json"), "utf-8")) as any[];
    const s2201 = k2.find((r) => r.sarg === 20 && r.shloka === 1)!;
    const r2201 = reconstructCompositionalShlokaMeaning({ kaanda: 2, sarga: 20, shloka: 1, coordinate: "2.20.1", sourceSanskrit: s2201.text });
    expect(r2201.englishMeaning).not.toContain("Rama");
    expect(r2201.proposition.predicate.sanskrit).toBe("जज्ञे");

    const k4 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", "4_kishkindhakanda.json"), "utf-8")) as any[];
    const s451 = k4.find((r) => r.sarg === 5 && r.shloka === 1)!;
    const r451 = reconstructCompositionalShlokaMeaning({ kaanda: 4, sarga: 5, shloka: 1, coordinate: "4.5.1", sourceSanskrit: s451.text });
    expect(r451.proposition.predicate.sanskrit).toBe("आचचक्षे");
    expect(r451.proposition.predicate.type).toBe("finite_verb");
  });
});
