import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildInspectableSemanticGraph } from "../lib/offline-telugu-semantic-engine/semantic-graph-builder";
import {
  exportApprovedExpertCorrections,
  saveExpertReview,
} from "../lib/offline-telugu-semantic-engine/expert-review-store";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "phase29-expert-guided-recovery");

describe("Phase 29 — Expert-Guided Translation Recovery", () => {
  it("generates all 5 required Phase 29 deliverables", () => {
    const files = [
      "phase29_vocabulary_recovery.json",
      "phase29_correction_queue.json",
      "phase29_expert_review_status.json",
      "phase29_before_after_metrics.json",
      "PHASE29_FINAL_REPORT.md",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(DIR, f))).toBe(true);
    }
  });

  it("prevents indeclinables (इव, यथा) and genitives (शापस्य) from becoming subject", () => {
    const g1 = buildInspectableSemanticGraph({
      coordinate: "1.22.10",
      sourceSanskrit: "मखवेदिम् समुत्सृज्य ततो रामः इव",
    }).graph;
    expect(g1.subject.sanskrit).not.toBe("इव");

    const g2 = buildInspectableSemanticGraph({
      coordinate: "1.49.17",
      sourceSanskrit: "शापस्य अन्तः कदा भविष्यति",
    }).graph;
    expect(g2.subject.sanskrit).not.toBe("शापस्य");
  });

  it("requires explicit approval before exporting corrections as gold training data", () => {
    const saved = saveExpertReview({
      coordinate: "1.1.1",
      sourceSanskrit: "तपस्स्वाध्याय निरतं",
      correctedTe: "Pending TE",
      correctedEn: "Pending EN",
      grammaticalNotes: "Pending note",
      errorCategory: "lexicon",
      approvalStatus: "pending",
      approvalStatusTe: "pending",
      approvalStatusEn: "pending",
      reviewer: "Phase29 Test",
    });
    expect(saved.approvalStatusTe).toBe("pending");
    expect(saved.approvalStatusEn).toBe("pending");
    expect(exportApprovedExpertCorrections().some((r) => r.coordinate === "1.1.1")).toBe(false);

    const revFile = path.join(ROOT, "data", "expert-reviews", "shloka_reviews.json");
    if (fs.existsSync(revFile)) fs.unlinkSync(revFile);
  });

  it("records zero regressions and reduced WRONG_SUBJECT on 100-shloka evaluation", () => {
    const m = JSON.parse(fs.readFileSync(path.join(DIR, "phase29_before_after_metrics.json"), "utf-8"));
    expect(m.evaluatedShlokas).toBe(100);
    expect(m.wrongSubjectReduction.teluguAfter).toBeLessThan(m.wrongSubjectReduction.teluguBefore);
    expect(m.teluguQuality.regressions).toBe(0);
    expect(m.englishQuality.regressions).toBe(0);
  });
});
