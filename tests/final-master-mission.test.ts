import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { saveExpertReview, loadExpertReviews } from "../lib/offline-telugu-semantic-engine/expert-review-store";

const ROOT = process.cwd();

describe("Final Master Mission — Integrity, Ablation & Revision History", () => {
  it("records original AI outputs and revision history in expert-review-store", () => {
    const tmpCoord = "1.1.1";
    const saved = saveExpertReview({
      coordinate: tmpCoord,
      sourceSanskrit: "तपस्स्वाध्याय निरतं",
      originalAiTe: "AI Telugu",
      originalAiEn: "AI English",
      correctedTe: "Corrected Telugu",
      correctedEn: "Corrected English",
      grammaticalNotes: "Verified test note",
      errorCategory: "lexicon",
      approvalStatus: "pending",
      reviewer: "Test Reviewer",
    });
    expect(saved.originalAiTe).toBe("AI Telugu");
    expect(saved.revisionHistory.length).toBeGreaterThanOrEqual(1);
    const all = loadExpertReviews();
    expect(all[tmpCoord]?.revisionHistory.length).toBeGreaterThanOrEqual(1);

    // Clean up test file write if this was the only entry
    const revFile = path.join(ROOT, "data", "expert-reviews", "shloka_reviews.json");
    if (Object.keys(all).length === 1 && fs.existsSync(revFile)) {
      fs.unlinkSync(revFile);
    }
  });

  it("verifies calibrated ML ablation, 7-Kanda recalculated counts, and final report exist", () => {
    const ablation = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "final-master-mission", "ml_ablation_calibrated.json"), "utf-8")
    );
    expect(ablation.results.length).toBe(4);

    const kanda = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports", "final-master-mission", "per_kanda_recalculated_counts.json"), "utf-8")
    );
    expect(kanda.grandTotal).toBe(22681);
    expect(kanda.kandaStats.length).toBe(7);

    expect(
      fs.existsSync(path.join(ROOT, "reports", "final-master-mission", "FINAL_MASTER_REPORT.md"))
    ).toBe(true);
  });
});
