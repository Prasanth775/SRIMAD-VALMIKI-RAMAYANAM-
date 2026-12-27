import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { reconstructSargaCompositionalMeanings } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 2: Compositional Representation & Reusable Reasoning", () => {
  it("applies upasarga + participle composition for unseen prefixed participles (e.g., प्रगतः, उपगतः)", () => {
    const tokens = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("प्रगतः उपगतः"));
    expect(tokens[0].bestMorph?.pos).toBe("participle");
    expect(tokens[0].bestMorph?.rule).toBe("upasarga_participle_composition");
    expect(tokens[1].bestMorph?.pos).toBe("participle");
    expect(tokens[1].bestMorph?.rule).toBe("upasarga_participle_composition");
  });

  it("produces complete structured representation for 1.1.16 with separated contextDerivedSubject and modifierAttachments", () => {
    const k1 = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", "1_balakanda.json"), "utf-8")
    ) as Array<{ sarg: number; shloka: number; text: string }>;
    const s1 = k1
      .filter((r) => r.sarg === 1 && r.shloka <= 16)
      .map((r) => ({ kaanda: 1, sarga: 1, shloka: r.shloka, coordinate: `1.1.${r.shloka}`, sourceSanskrit: r.text }));

    const r16 = reconstructSargaCompositionalMeanings({ shlokas: s1 }).find((r) => r.coordinate === "1.1.16")!;
    expect(r16.proposition.conjunctions).toEqual(["च", "एव"]);
    expect(r16.proposition.contextDerivedSubject).toEqual({
      sanskrit: "रामो",
      en: "Rama",
      te: "శ్రీరాముడు",
      sourceCoordinate: "1.1.15",
    });
    expect(r16.proposition.modifierAttachments).toEqual(
      expect.arrayContaining([
        { modifier: "सर्वदा", target: "अभिगतः", relation: "temporal_modifier" },
        { modifier: "सद्भिः", target: "अभिगतः", relation: "passive_agent" },
        { modifier: "सदा", target: "प्रियदर्शनः", relation: "temporal_modifier" },
        { modifier: "सिन्धुभिः", target: "समुद्र", relation: "simile_instrument" },
      ])
    );
    expect(r16.humanVerified).toBe(false);
  });
});
