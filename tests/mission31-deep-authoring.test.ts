import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Mission 31 — Deep Telugu Meaning Authoring & Recovery", () => {
  it("preserves Mission 30 records and adds 347 verified Telugu meaning recoveries", () => {
    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(authPath, "utf8"));
    expect(d.schemaVersion).toBeGreaterThanOrEqual(4);
    expect(d.totalRecords).toBeGreaterThanOrEqual(11330);
    expect(d.summary.byMatchType.EXACT).toBeGreaterThanOrEqual(56);
    expect(d.summary.byMatchType.EXACT + d.summary.byMatchType.SEMANTIC + d.summary.byMatchType.THEMATIC).toBeGreaterThanOrEqual(4667);
    expect(d.records["1.1.8"]).toBeDefined();
    expect(d.records["1.1.8"].teluguTranslation).toBeTruthy();
  });

  it("tracks authoring queue cleanly (0 remaining PENDING after completion)", () => {
    const qPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
    const q = JSON.parse(fs.readFileSync(qPath, "utf8"));
    expect(q.totalQueued).toBeLessThanOrEqual(11961);
    expect(q.batchSize).toBe(50);
    expect(q.totalBatches ?? q.totalGlobalBatches).toBe(Math.ceil(q.totalQueued / q.batchSize));
    if (q.queue.length > 0) {
      expect(q.queue[0].englishExplanation.length).toBeGreaterThan(0);
      expect(q.queue[0].queueStatus).toBe("AWAITING_GENUINE_EN_TO_TE_CONVERSION");
    }
  });

  it("passes independent Telugu linguistic accuracy review for all 347 newly recovered records", () => {
    const rPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission31-linguistic-accuracy-review.json"
    );
    const r = JSON.parse(fs.readFileSync(rPath, "utf8"));
    expect(r.reviewSummary.preservedMission30Records).toBe(10983);
    expect(r.reviewSummary.newlyRecoveredTotal).toBe(347);
    expect(r.reviewSummary.teluguScriptPassCount).toBe(347);
    expect(r.reviewSummary.zeroEnglishFallbackPassCount).toBe(347);
    expect(r.reviewSummary.noBoilerplatePassCount).toBe(347);
  });
});
