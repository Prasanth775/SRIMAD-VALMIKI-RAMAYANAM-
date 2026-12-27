import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { analyzeTokenCandidates } from "../lib/sanskrit-engine/morphology-candidates";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure, selectRankedCandidate } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import {
  buildShlokaMeaningRepresentation,
  detectUpasargaPrefix,
  resolveEpithetOrName,
} from "../lib/sanskrit-engine/semantic-representation";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";

describe("Phase 2 — Advanced Local Sanskrit Understanding Engine", () => {
  it("produces multiple morphological candidates for ambiguous endings without fabricating unknown meanings", () => {
    const known = analyzeTokenCandidates("धर्मम्");
    expect(known.knownInLexicon).toBe(true);
    expect(known.morphCandidates.length).toBeGreaterThanOrEqual(2);

    const unknown = analyzeTokenCandidates("अज्ञातपदे");
    expect(unknown.knownInLexicon).toBe(false);
    expect(unknown.englishMeaning).toBeNull();
    expect(unknown.teluguMeaning).toBeNull();
    expect(unknown.morphCandidates.length).toBeGreaterThanOrEqual(2); // 7th locative + 1st/2nd dual
  });

  it("generates Padachheda, Anvaya structure, and Sarga-context IMR for real Ramayana verses", () => {
    const sh1 = lookupVerifiedShloka(1, 1, 1)!;
    const sh2 = lookupVerifiedShloka(1, 1, 2)!;
    const pad = generatePadachheda(sh1.originalSanskrit);
    const anv = analyzeAnvayaStructure(pad);
    const imr = buildShlokaIMR({
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      prevCoordinate: null,
      nextCoordinate: "1.1.2",
      nextText: sh2.originalSanskrit,
      padachheda: pad,
      anvaya: anv,
      hasVerifiedTatparya: true,
    });

    expect(pad.rawTokens.length).toBeGreaterThan(5);
    expect(anv.clauseCount).toBeGreaterThanOrEqual(1);
    expect(imr.entitiesDetected).toContain("Valmiki");
    expect(imr.entitiesDetected).toContain("Narada");
    expect(imr.readiness).toBe("READY_FOR_GENERATION");
  });

  it("verifies full 22,681-shloka Phase 2 understanding report across all 7 Kandas and 636 Sargas", () => {
    const reportPath = path.join(process.cwd(), "reports", "phase2_sanskrit_understanding_report.json");
    expect(fs.existsSync(reportPath)).toBe(true);
    const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));

    expect(report.totalShlokas).toBe(22681);
    expect(report.totalSargas).toBe(636);
    expect(report.totalTokens).toBe(253330);
    expect(report.morphResolvedTokens).toBeGreaterThan(100000);
    expect(report.contextLinkedShlokas).toBe(22681);
    const r = report.readinessTotals;
    expect(r.READY_FOR_GENERATION + r.NEEDS_REVIEW + r.INSUFFICIENT_EVIDENCE).toBe(22681);
  });

  it("verifies Phase 3 expanded epic verbs/sandhi, candidate ranking, and 74,074-token corpus-derived lexicon", () => {
    const verb = analyzeTokenCandidates("उवाच");
    expect(verb.knownInLexicon).toBe(true);
    expect(verb.morphCandidates[0].root).toContain("वच्");
    expect(verb.morphCandidates[0].lakara).toContain("Perfect");

    const sandhi = analyzeTokenCandidates("दैवतैश्च");
    expect(sandhi.sandhiCandidates.some((s) => s.parts.includes("च"))).toBe(true);

    const ambig = analyzeTokenCandidates("धर्मम्");
    const rankedWithVerb = selectRankedCandidate(ambig, true);
    expect(rankedWithVerb?.karaka).toBe("karma");

    const lexPath = path.join(process.cwd(), "data", "knowledge-base", "corpus_derived_lexicon.json");
    expect(fs.existsSync(lexPath)).toBe(true);
    const lex = JSON.parse(fs.readFileSync(lexPath, "utf-8"));
    expect(lex.summary.uniqueTokens).toBe(74074);
    expect(
      lex.summary.verifiedMeaningCount +
        lex.summary.grammaticalCandidateOnlyCount +
        lex.summary.unknownCount
    ).toBe(74074);
  });

  it("verifies Phase 4 Semantic Evidence Graph, epithet/upasarga analysis, and Shloka Meaning Representation", () => {
    expect(resolveEpithetOrName("राघवः")?.canonicalEntity).toBe("Rama");
    expect(resolveEpithetOrName("मैथिलीम्")?.canonicalEntity).toBe("Sita");
    expect(detectUpasargaPrefix("उपागम्य")?.prefix).toBe("उप");

    const sh = lookupVerifiedShloka(1, 1, 1)!;
    const pad = generatePadachheda(sh.originalSanskrit);
    const anv = analyzeAnvayaStructure(pad);
    const imr = buildShlokaIMR({
      kanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      prevCoordinate: null,
      nextCoordinate: null,
      padachheda: pad,
      anvaya: anv,
      hasVerifiedTatparya: true,
    });
    const smr = buildShlokaMeaningRepresentation(imr, pad, anv);
    expect(smr.coordinate).toBe("1.1.1");
    expect(smr.contextualEntities).toContain("Valmiki");

    const seg = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "knowledge-base", "semantic_evidence_graph.json"), "utf-8")
    );
    expect(seg.summary.totalUniqueTokens).toBe(74074);
    expect(
      seg.summary.verifiedCount +
        seg.summary.contextualCandidateCount +
        seg.summary.grammaticalOnlyCount +
        seg.summary.unknownCount
    ).toBe(74074);

    const p4 = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "reports", "phase4_semantic_eval_report.json"), "utf-8")
    );
    expect(p4.totalShlokas).toBe(22681);
    expect(
      p4.semanticRepresentationCompleteness.COMPLETE +
        p4.semanticRepresentationCompleteness.PARTIAL +
        p4.semanticRepresentationCompleteness.INSUFFICIENT
    ).toBe(22681);
  });
});
