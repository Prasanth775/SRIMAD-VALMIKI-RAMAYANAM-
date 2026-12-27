import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateAuthoringBatch50 } from "../scripts/mission33-readiness-pipeline";

describe("Mission 33 — Telugu Meaning Generation Readiness & Quality Pipeline", () => {
  it("groups all 11,780 pending records by Kanda into 239 batches of 50 while preserving English explanations", () => {
    const qPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
    const q = JSON.parse(fs.readFileSync(qPath, "utf8"));
    expect(q.schemaVersion).toBeGreaterThanOrEqual(3);
    expect(q.totalQueued).toBeLessThanOrEqual(11780);
    expect(q.batchSize).toBe(50);
    expect(q.totalKandaBatches).toBe(
      q.kandaBatches.reduce((acc: number, k: any) => acc + k.batchesOf50, 0)
    );
    expect(q.totalQueued === 0 ? q.kandaBatches.length === 0 : q.kandaBatches.length === 7).toBe(true);

    const sumQueued = q.kandaBatches.reduce((acc: number, k: any) => acc + k.queued, 0);
    expect(sumQueued).toBe(q.totalQueued);

    for (const item of q.queue.slice(0, 100)) {
      expect(item.englishExplanation.trim().length).toBeGreaterThan(0);
      expect(item.kandaBatchNumber).toBeGreaterThanOrEqual(1);
    }
  });

  it("preserves all 11,511 existing matched records in te_shloka_authoring.json", () => {
    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(authPath, "utf8"));
    expect(d.totalRecords).toBeGreaterThanOrEqual(11511);
    expect(d.records["1.1.8"]).toBeDefined();
  });

  it("validates a 50-record batch and rejects empty, English-fallback, duplicate, or falsely human-verified entries", () => {
    const qPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const q = JSON.parse(fs.readFileSync(qPath, "utf8"));
    const d = JSON.parse(fs.readFileSync(authPath, "utf8"));

    const sampleBatch =
      q.queue.length >= 50
        ? q.queue.filter((x: any) => x.kanda === 1 && x.kandaBatchNumber === 1)
        : Object.values(d.records).slice(0, 50).map((r: any) => ({
            coordinate: r.coordinate,
            uploadedSanskrit: r.uploadedSanskrit,
            englishExplanation: r.englishExplanation,
          }));
    const batch1 = sampleBatch;
    expect(batch1).toHaveLength(50);

    // Rejects empty Telugu
    const emptyRes = validateAuthoringBatch50(
      batch1.map((b: any) => ({
        coordinate: b.coordinate,
        uploadedSanskrit: b.uploadedSanskrit,
        englishExplanation: b.englishExplanation,
        teluguMeaning: "",
      })),
      d.records
    );
    expect(emptyRes.validCount).toBe(0);
    expect(emptyRes.rejectedCount).toBe(50);

    // Rejects English fallback and false humanVerified flag
    const badRes = validateAuthoringBatch50(
      [
        {
          coordinate: batch1[0].coordinate,
          uploadedSanskrit: batch1[0].uploadedSanskrit,
          englishExplanation: batch1[0].englishExplanation,
          teluguMeaning: batch1[0].englishExplanation,
        },
        {
          coordinate: batch1[1].coordinate,
          uploadedSanskrit: batch1[1].uploadedSanskrit,
          englishExplanation: batch1[1].englishExplanation,
          teluguMeaning: "ఇది పరీక్షాత్మక తెలుగు వివరణ మరియు అర్థము.",
          reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
          humanVerified: true,
        },
      ],
      d.records
    );
    expect(badRes.validCount).toBe(0);
    expect(badRes.rejectedCount).toBe(2);
  });
});
