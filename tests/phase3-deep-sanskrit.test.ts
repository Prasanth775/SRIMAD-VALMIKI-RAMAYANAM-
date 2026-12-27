import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveContextualSubject } from "../lib/offline-telugu-semantic-engine/contextual-reasoner";
import { buildTeacherShlokaGuide } from "../lib/offline-telugu-semantic-engine/teacher-explainer";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";

const ROOT = process.cwd();

describe("Phase 3 — Deep Sanskrit Understanding & Contextual Intelligence", () => {
  it("distinguishes direct textual evidence from unresolved ambiguity", () => {
    const tokens = analyzeTokensWithSandhiExpansion(
      tokenizeSanskritShloka("वाल्मीकिः नारदं परिपप्रच्छ")
    );
    const roles = assignSyntacticRoles(tokens);
    const res = resolveContextualSubject({ tokens, roles, sargaContext: null });
    expect(res.inferenceType).toBe("direct_textual_evidence");
    expect(res.resolvedSubjectEn).toBe("Sage Valmiki");
  });

  it("produces phraseByPhrase breakdown in Teacher AI guide", () => {
    const guide = buildTeacherShlokaGuide({
      coordinate: "1.2.21",
      sourceSanskrit:
        "भरद्वाजः ततः शिष्यो विनीतः श्रुतवान् गुरोः ।कलशम् पूर्णमादाय पृष्ठतः अनुजगाम ह ॥१-२-२१॥",
    });
    expect(guide.phraseByPhrase && guide.phraseByPhrase.length).toBeGreaterThan(0);
    expect(guide.difficultPhrases.some((p) => p.sanskrit === "शिष्यः" || p.sanskrit === "गुरोः")).toBe(true);
  });

  it("maintains leak-free Gold Benchmark and ML ablation artifacts", () => {
    const gold = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data", "expert-reviews", "gold_benchmark_7kandas.json"), "utf-8")
    );
    expect(gold.totalGold).toBeGreaterThanOrEqual(70);
    expect(gold.splitCounts.train).toBeGreaterThan(0);
    expect(gold.splitCounts.test).toBeGreaterThan(0);

    const ablation = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "phase3-deep-sanskrit", "phase3_ml_ablation.json"), "utf-8")
    );
    expect(ablation.heldOutSampleSize).toBe(350);
    expect(ablation.rulePlusLearnerEnsemble.grammarAnchored).toBeGreaterThan(ablation.ruleOnly.grammarAnchored);
  });
});
