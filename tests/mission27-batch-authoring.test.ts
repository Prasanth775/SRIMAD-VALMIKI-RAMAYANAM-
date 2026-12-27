import { describe, expect, it } from "vitest";
import {
  computeMission27Progress,
  exportPendingBatch,
  loadTeShlokaAuthoringDataset,
} from "../scripts/mission27-batch-authoring";

describe("Mission 27 — English-to-Telugu Batch Authoring Pipeline", () => {
  it("reports exact English source availability and honest Telugu conversion coverage", () => {
    const stats = computeMission27Progress();
    expect(stats.totalUploadedRecords).toBe(23291);
    expect(stats.englishTranslationAvailable).toBe(23291);
    expect(stats.englishExplanationAvailable).toBe(23291);
    expect(stats.teluguTranslationConverted).toBeGreaterThanOrEqual(53);
    expect(stats.teluguExplanationConverted).toBeGreaterThanOrEqual(1);
    expect(stats.pendingTranslationConversion).toBeLessThanOrEqual(23238);
    expect(stats.pendingExplanationConversion).toBeLessThanOrEqual(23290);
    expect(stats.perKanda).toHaveLength(7);
  });

  it("preserves the 1.1.8 pilot in te_shloka_authoring.json", () => {
    const dataset = loadTeShlokaAuthoringDataset();
    expect(dataset.records["1.1.8"]).toBeDefined();
    expect(dataset.records["1.1.8"].teluguTranslation).toBeTruthy();
    expect(dataset.records["1.1.8"].teluguExplanation).toBeTruthy();
    expect(dataset.records["1.1.8"].authoringStatus).toBe("MACHINE_ASSISTED_REVIEW_REQUIRED");
  });

  it("exports resumable batches of 25-50 pending records without including already-authored 1.1.8", () => {
    const batch = exportPendingBatch(1, 25, 0);
    expect(batch).toHaveLength(25);
    expect(batch.some((b) => b.coordinate === "1.1.8")).toBe(false);
    expect(batch[0].englishTranslation.length).toBeGreaterThan(0);
    expect(batch[0].englishExplanation.length).toBeGreaterThan(0);
  });
});
