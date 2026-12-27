import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

function getShlokaText(file: string, sarg: number, shloka: number): string {
  const data = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", file), "utf-8")) as Array<{
    sarg: number;
    shloka: number;
    text: string;
  }>;
  return data.find((r) => r.sarg === sarg && r.shloka === shloka)!.text;
}

describe("Mission 3: Finite Verb, Vibhakti & Negation Scope Regression Tests", () => {
  it("6.1.2: does not negate कृतम् from second-clause 'न शक्यम्' and treats हनुमता as v3 (not v1 subject)", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 6,
      sarga: 1,
      shloka: 2,
      coordinate: "6.1.2",
      sourceSanskrit: getShlokaText("6_yudhhakanda.json", 1, 2),
    });
    expect(res.proposition.negated).toBe(false);
    expect(res.proposition.predicate.sanskrit).toBe("कृतम्");
    expect(res.proposition.instrument.sanskrit).toBe("हनुमता");
    expect(res.teluguMeaning).not.toContain("చేయబడలేదు");
    expect(res.humanVerified).toBe(false);
  });

  it("5.1.1: resolves finite verb इयेष (Lit 3rd sg) and does not treat genitive रावणनीतायाः as subject", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 5,
      sarga: 1,
      shloka: 1,
      coordinate: "5.1.1",
      sourceSanskrit: getShlokaText("5_sundarakanda.json", 1, 1),
    });
    expect(res.proposition.predicate.sanskrit).toBe("इयेष");
    expect(res.proposition.predicate.type).toBe("finite_verb");
    expect(res.proposition.predicate.lakara).toBe("Lit");
    expect(res.proposition.subject.sanskrit).not.toBe("रावणनीतायाः");
    expect(res.englishStatus).toBe("PARTIAL_SUPPORTED");
  });

  it("2.1.1: resolves passive participle नीतः as predicate and treats भरतेन (-एन) as v3 instrumental", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 2,
      sarga: 1,
      shloka: 1,
      coordinate: "2.1.1",
      sourceSanskrit: getShlokaText("2_ayodhyakanda.json", 1, 1),
    });
    expect(res.proposition.predicate.sanskrit).toBe("नीतः");
    expect(res.proposition.subject.sanskrit).not.toBe("भरतेन");
  });

  it("7.1.1: resolves finite verb आजग्मुः (Lit 3rd pl) and infinitive प्रतिनन्दितुम् with ऋषयः as subject", () => {
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 7,
      sarga: 1,
      shloka: 1,
      coordinate: "7.1.1",
      sourceSanskrit: getShlokaText("7_uttarakanda.json", 1, 1),
    });
    expect(res.proposition.subject.sanskrit).toBe("ऋषयः");
    expect(res.proposition.predicate.sanskrit).toBe("आजग्मुः");
    expect(res.proposition.predicate.type).toBe("finite_verb");
    expect(res.proposition.infinitive.sanskrit).toBe("प्रतिनन्दितुम्");
  });
});
