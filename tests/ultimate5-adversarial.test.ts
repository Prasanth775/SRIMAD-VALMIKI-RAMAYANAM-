import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import { analyzeSamasa } from "../lib/offline-telugu-semantic-engine/samasa-analyzer";
import type { SargaContextState, ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const makeInput = (coordinate: string, sourceSanskrit: string): ValidatedShlokaInput => {
  const [kaanda, sarga, shloka] = coordinate.split(".").map(Number);
  return {
    kaanda,
    kandaName: `Kanda ${kaanda}`,
    sarga,
    shloka,
    coordinate,
    sourceSanskrit,
  };
};

describe("Ultimate Phase 5 — Adversarial Semantic Faithfulness Tests", () => {
  const fakeContext: SargaContextState = {
    kaanda: 1,
    sarga: 1,
    activeSpeaker: { sanskrit: "वाल्मीकिः", te: "వాల్మీకి మహర్షి" },
    activeListener: { sanskrit: "नारदम्", te: "నారద మహర్షిని" },
    activeActor: { sanskrit: "वाल्मीकिः", te: "వాల్మీకి మహర్షి" },
    recentEntities: [{ sanskrit: "वाल्मीकिः", te: "వాల్మీకి మహర్షి" }],
    lastCoordinate: "1.1.1",
  };

  it("1. Prevents inventing a subject from the previous verse when no pronoun exists", () => {
    const res = translateShlokaOfflineBilingual({
      input: makeInput("1.1.2", "कोन्वस्मिन् साम्प्रतं लोके गुणवान् कश्च वीर्यवान् ।"),
      sargaContext: fakeContext,
    });
    expect(res.bilingualRecord.teluguMeaning).not.toContain("వాల్మీకి");
    expect(res.bilingualRecord.teluguMeaning).not.toContain("నారద");
    expect(res.bilingualRecord.contextReferences).toEqual([]);
  });

  it("2. Prevents injecting an action absent from the current verse", () => {
    const raw = tokenizeSanskritShloka("लोके गुणवान् वीर्यवान् धर्मज्ञः ।");
    const analyzed = analyzeTokensWithSandhiExpansion(raw);
    const roles = assignSyntacticRoles(analyzed);
    const rec = reconstructShlokaMeaning({ tokens: analyzed, roles, context: fakeContext });
    expect(rec.actionTe).toBeNull();
    expect(rec.actionEn).toBeNull();
    expect(rec.actionProvenance).toBe("none");
  });

  it("3. Never adds negation without Sanskrit negation evidence", () => {
    const res = translateShlokaOfflineBilingual({
      input: makeInput("1.1.1", "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् । नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥"),
      sargaContext: null,
    });
    expect(res.bilingualRecord.englishMeaning).not.toMatch(/\b(not|never|did not|is not)\b/i);
    expect(res.bilingualRecord.teluguMeaning).not.toMatch(/(లేదు|కాదు|వద్దు)/);
  });

  it("4. Completely eliminates generic Telugu negation boilerplate", () => {
    const r37 = translateShlokaOfflineBilingual({
      input: makeInput("1.1.37", "न च इच्छत् पितुर् आदेशात् राज्यम् रामो महाबलः ।"),
      sargaContext: null,
    });
    expect(r37.bilingualRecord.teluguMeaning).not.toContain("ఒక విషయాన్ని నిషేధించడం లేదా లేదని స్పష్టం చేయడం జరిగింది");
    expect(r37.bilingualRecord.englishMeaning).not.toContain("A negation or prohibition is expressed here");
  });

  it("5. Blocks WEAK_INFERENCE or unresolved tokens from producing definitive translations", () => {
    const res = translateShlokaOfflineBilingual({
      input: makeInput("9.99.99", "अज्ञातपदसमूहः विचित्रकल्पनात्मकः ।"),
      sargaContext: null,
    });
    expect(res.bilingualRecord.englishOutputType).toBe("INSUFFICIENT_EVIDENCE");
    expect(res.bilingualRecord.teluguOutputType).toBe("INSUFFICIENT_EVIDENCE");
    expect(res.bilingualRecord.englishMeaning).toBe("Meaning not available with sufficient evidence.");
    expect(res.bilingualRecord.teluguMeaning).toBe("తగిన ఆధారాలతో కూడిన అర్థం అందుబాటులో లేదు.");
  });

  it("6. Resolves productive Samasa compound heads accurately", () => {
    const s1 = analyzeSamasa("महापराक्रमः");
    const s2 = analyzeSamasa("वानरगणः");
    expect(s1.isCompound).toBe(true);
    expect(s1.enMeaning).toBeTruthy();
    expect(s2.isCompound).toBe(true);
    expect(s2.teMeaning).toBeTruthy();
  });

  it("7. Reconstructs multi-clause structure when multiple finite verbs or participles exist", () => {
    const raw = tokenizeSanskritShloka("रामः वनम् गत्वा रावणम् हन्ति नन्दति च ।");
    const analyzed = analyzeTokensWithSandhiExpansion(raw);
    const roles = assignSyntacticRoles(analyzed);
    const rec = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });
    expect((rec.clauses || []).length).toBeGreaterThanOrEqual(2);
  });

  it("8. Classifies ktva/lyap participles as subordinate_participle with current_verse provenance", () => {
    const raw = tokenizeSanskritShloka("रामः सीताम् दृष्ट्वा उवाच ।");
    const analyzed = analyzeTokensWithSandhiExpansion(raw);
    const roles = assignSyntacticRoles(analyzed);
    const rec = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });
    const partClause = (rec.clauses || []).find((c) => c.clauseType === "subordinate_participle");
    expect(partClause).toBeDefined();
    expect(partClause?.actionProvenance).toBe("current_verse");
  });

  it("9. Evaluates English and Telugu independently without cross-language leakage", () => {
    const bal = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "valmiki-bilingual-semantic", "1_balakanda.json"), "utf-8")
    ).records["1.1.2"];
    expect(bal.englishMeaning).not.toMatch(/[\u0C00-\u0C7F\u0900-\u097F]/);
    expect(bal.teluguMeaning).not.toMatch(/[A-Za-z\u0900-\u097F]/);
  });

  it("10. Ensures UNRECOVERABLE records never contain fabricated filler text", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "valmiki-bilingual-semantic", "manifest.json"), "utf-8")
    );
    expect(manifest.totalShlokas).toBe(22681);
    const k1 = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "valmiki-bilingual-semantic", "1_balakanda.json"), "utf-8")
    ).records;
    for (const rec of Object.values(k1) as Array<any>) {
      if (rec.englishOutputType === "INSUFFICIENT_EVIDENCE") {
        expect(rec.englishMeaning).toBe("Meaning not available with sufficient evidence.");
      }
      if (rec.teluguOutputType === "INSUFFICIENT_EVIDENCE") {
        expect(rec.teluguMeaning).toBe("తగిన ఆధారాలతో కూడిన అర్థం అందుబాటులో లేదు.");
      }
    }
  });
});
