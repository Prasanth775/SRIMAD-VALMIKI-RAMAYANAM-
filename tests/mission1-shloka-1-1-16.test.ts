import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructSargaCompositionalMeanings } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";
import { evaluateTeluguTranslationQuality } from "../lib/offline-telugu-semantic-engine/quality-evaluator";

describe("Mission 1: Bala Kanda 1.1.16 Deep Semantic Fix & Regression Suite", () => {
  const k1Path = path.join(process.cwd(), "data", "ValmikiRamayana", "1_balakanda.json");
  const k1 = JSON.parse(fs.readFileSync(k1Path, "utf-8")) as Array<{
    sarg: number;
    shloka: number;
    text: string;
  }>;
  const sarga1UpTo16 = k1
    .filter((r) => r.sarg === 1 && r.shloka <= 16)
    .map((r) => ({
      kaanda: 1,
      sarga: 1,
      shloka: r.shloka,
      coordinate: `1.1.${r.shloka}`,
      sourceSanskrit: r.text,
    }));

  it("correctly infers instrumental plural (-भिः) morphology for सद्भिः, सिन्धुभिः, and unseen -भिः forms", () => {
    const tokens = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka("सद्भिः सिन्धुभिः वसुभिः"));
    const sadbhih = tokens.find((t) => t.normalized === "सद्भिः");
    const sindhubhih = tokens.find((t) => t.normalized === "सिन्धुभिः");
    const vasubhih = tokens.find((t) => t.normalized === "वसुभिः");

    expect(sadbhih?.bestMorph?.vibhakti).toBe(3);
    expect(sadbhih?.bestMorph?.number).toBe("plural");
    expect(sindhubhih?.bestMorph?.vibhakti).toBe(3);
    expect(sindhubhih?.bestMorph?.number).toBe("plural");
    expect(vasubhih?.bestMorph?.vibhakti).toBe(3);
    expect(vasubhih?.bestMorph?.number).toBe("plural");
    expect(vasubhih?.bestMorph?.rule).toBe("subanta_tritiya_plural_bhih");
  });

  it("excludes simile-internal instrumental argument (सिन्धुभिः after इव) from main-clause instrument", () => {
    const shloka16 = sarga1UpTo16.find((s) => s.shloka === 16)!;
    const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(shloka16.sourceSanskrit));
    const roles = assignSyntacticRoles(analyzed);

    expect(roles.instrument?.normalized).toBe("सद्भिः");
    expect(roles.time?.normalized).toBe("सर्वदा");
  });

  it("resolves 1.1.16 with zero unresolved words, Rama context, complete Anvaya, simile argument, and natural bilingual outputs", () => {
    const results = reconstructSargaCompositionalMeanings({ shlokas: sarga1UpTo16 });
    const r16 = results.find((r) => r.coordinate === "1.1.16")!;

    expect(r16.unresolvedWords).toEqual([]);
    expect(r16.proposition.groundedContentRatio).toBe(1);
    expect(r16.proposition.subject.sanskrit).toBe("रामो");
    expect(r16.proposition.predicate.sanskrit).toBe("अभिगतः");
    expect(r16.proposition.predicate.type).toBe("participial_predicate");
    expect(r16.proposition.instrument.sanskrit).toBe("सद्भिः");
    expect(r16.proposition.time.sanskrit).toBe("सर्वदा");
    expect(r16.proposition.similes).toEqual([
      {
        targetEn: "ocean",
        targetTe: "సముద్రము",
        argEn: "by rivers",
        argTe: "నదులచే",
        marker: "इव",
      },
    ]);
    expect(r16.proposition.subject.modifiersEn).toEqual(["noble", "impartial toward all", "pleasing to behold"]);
    expect(r16.proposition.subject.modifiersTe).toEqual(["పూజ్యుడు", "అందరి పట్ల సమభావం కలవాడు", "చూడముచ్చటైనవాడు"]);
    expect(r16.anvaya).toContain("सिन्धुभिः");
    expect(r16.anvaya).toContain("सदा");
    expect(r16.anvaya).toContain("अभिगतः");

    expect(r16.englishStatus).toBe("COMPLETE_SUPPORTED");
    expect(r16.teluguStatus).toBe("COMPLETE_SUPPORTED");
    expect(r16.englishMeaning).toBe(
      "Rama is always approached by the virtuous, just as the ocean is by rivers; he is noble, impartial toward all, and always pleasing to behold."
    );
    expect(r16.teluguMeaning).toBe(
      "నదులచే సముద్రము వలె, శ్రీరాముడు ఎల్లప్పుడూ సజ్జనులచే ఆశ్రయించబడినవాడు; ఆయన పూజ్యుడు, అందరి పట్ల సమభావం కలవాడు, మరియు ఎల్లప్పుడూ చూడముచ్చటైనవాడు అయి ఉన్నారు."
    );
    expect(r16.humanVerified).toBe(false);

    const teEval = evaluateTeluguTranslationQuality({
      teluguText: r16.teluguMeaning,
      reconstructed: {
        mood: "DESCRIPTIVE",
        actorTe: r16.proposition.subject.te,
        listenerTe: null,
        objectTe: null,
        participleObjectTe: null,
        locationTe: null,
        timeTe: r16.proposition.time.te,
        actionTe: r16.proposition.predicate.te,
        participleTe: null,
        actorEn: r16.proposition.subject.en,
        listenerEn: null,
        objectEn: null,
        participleObjectEn: null,
        locationEn: null,
        timeEn: r16.proposition.time.en,
        actionEn: r16.proposition.predicate.en,
        participleEn: null,
        actorProvenance: "context_disambiguated",
        objectProvenance: "none",
        actionProvenance: "current_verse",
        clauses: [],
        dependencyGraph: { clauses: [], relations: [] },
        verifiedTokenCount: 13,
        weakInferenceTokenCount: 0,
        negated: false,
        resolvedPronouns: [],
        usedContextRefs: r16.sargaContextUsed,
        anvayaOrder: r16.anvaya,
        knownRatio: 1,
        hasUnresolvedNominative: false,
        ambiguousMultiNominative: false,
      },
      outputType: "EXACT_SEMANTIC",
    });
    expect(teEval.passed).toBe(true);
  });
});
