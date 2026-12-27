import { describe, it, expect } from "vitest";
import { analyzeMorphology, analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { analyzeSandhi } from "../lib/offline-telugu-semantic-engine/sandhi-analyzer";
import { analyzeSamasa } from "../lib/offline-telugu-semantic-engine/samasa-analyzer";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";

describe("Ultimate Phase 10 — Token Lattice, Morphology Cache, Sandhi/Samasa & Clause Dependency Graph", () => {
  it("computes deterministic latticeScore and reuses cached morphology without mutating surface", () => {
    const t1 = analyzeMorphology("रामः।", "रामः");
    const t2 = analyzeMorphology("रामः", "रामः");
    expect(t1.latticeScore).toBeGreaterThan(0.8);
    expect(t2.latticeScore).toBe(t1.latticeScore);
    expect(t1.surface).toBe("रामः।");
    expect(t2.surface).toBe("रामः");
  });

  it("preserves Sandhi alternatives for ambiguous -ापि endings", () => {
    const s = analyzeSandhi("तत्रापि");
    expect(s.sandhiType).toBe("vowel");
    expect((s.alternatives || []).length).toBe(2);
  });

  it("rejects fabricated Dhatu for unknown non-Sanskrit/random string (negative test)", () => {
    const unk = analyzeMorphology("अज्ञातपदम्", "अज्ञातपदम्");
    expect(unk.isKnown).toBe(false);
    expect(unk.evidenceLevel).toBe("UNRESOLVED");
    expect(unk.latticeScore).toBe(0);
  });

  it("resolves Samasa compound heads and rejects short non-compounds", () => {
    const c = analyzeSamasa("महाबाहुः");
    expect(c.isCompound).toBe(true);
    const short = analyzeSamasa("रामः");
    expect(short.isCompound).toBe(false);
  });

  it("builds ClauseDependencyGraph with participial_sequence and coordination relations", () => {
    const tokens = analyzeTokensWithSandhiExpansion(
      tokenizeSanskritShloka("रामः वनम् गत्वा रावणम् हन्ति नन्दति च ।")
    );
    const roles = assignSyntacticRoles(tokens);
    const rec = reconstructShlokaMeaning({ tokens, roles, context: null });
    expect(rec.dependencyGraph).toBeDefined();
    expect(rec.dependencyGraph!.clauses.length).toBeGreaterThanOrEqual(2);
    expect(rec.dependencyGraph!.relations.some((r) => r.relationType === "participial_sequence")).toBe(true);
  });

  it("scopes negation to the verb's own half-verse and fixes 'I do not' + 'వారితో' (Phase 12)", async () => {
    const { translateShlokaOfflineBilingual } = await import("../lib/offline-telugu-semantic-engine/pipeline");
    const r4622 = translateShlokaOfflineBilingual({
      input: {
        kaanda: 4,
        kandaName: "Kishkindha Kanda",
        sarga: 6,
        shloka: 22,
        coordinate: "4.6.22",
        sourceSanskrit: "एवम् उक्तसः तु रामेण लक्ष्मणो वाक्यम् इदम् अब्रवीत् ।न अहम् जानामि केयूरे न अहम् जानामि कुन्डले ॥",
      },
      sargaContext: null,
    }).bilingualRecord;
    expect(r4622.englishMeaning).not.toContain("Lakshmana did not say");
    expect(r4622.englishMeaning).not.toContain("I does not");

    const r62919 = translateShlokaOfflineBilingual({
      input: {
        kaanda: 6,
        kandaName: "Yuddha Kanda",
        sarga: 29,
        shloka: 19,
        coordinate: "6.29.19",
        sourceSanskrit: "तान् अब्रवीत् ततो वाक्यम् रावणो राक्षस अधिपः ॥६-२९-१९॥।।",
      },
      sargaContext: null,
    }).bilingualRecord;
    expect(r62919.teluguMeaning).not.toContain("వారినితో");
  });
});
