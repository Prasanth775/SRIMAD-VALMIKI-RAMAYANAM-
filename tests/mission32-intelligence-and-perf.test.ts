import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findVerifiedTeluguForUploadedShloka } from "@/lib/corpus/verified-telugu-lookup";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";
import { normalizeSanskritSandhiAware } from "../scripts/mission32-meaning-intelligence";

describe("Mission 32 — Advanced Telugu Meaning Intelligence & Performance", () => {
  it("records 11,511 matched Telugu meanings and 11,780 profiled pending records", () => {
    const authPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const d = JSON.parse(fs.readFileSync(authPath, "utf8"));
    expect(d.schemaVersion).toBeGreaterThanOrEqual(5);
    expect(d.totalRecords).toBeGreaterThanOrEqual(11511);
    expect(d.summary.byMatchType.EXACT).toBeGreaterThanOrEqual(56);
    expect(d.summary.byMatchType.EXACT + d.summary.byMatchType.SEMANTIC).toBeGreaterThanOrEqual(149);

    const qPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
    const q = JSON.parse(fs.readFileSync(qPath, "utf8"));
    expect(q.totalQueued).toBeLessThanOrEqual(11780);
    expect(q.batchSize).toBe(50);

    if (q.queue.length > 0) {
      const batch1 = q.queue.filter((x: any) => x.batchNumber === 1);
      expect(batch1).toHaveLength(50);
      for (const item of batch1) {
        expect(item.englishExplanation.trim().length).toBeGreaterThan(0);
        expect(item.kandaBatchNumber).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("uses per-Sarga lazy shards and Sandhi-aware normalization", () => {
    const shardDir = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
    expect(fs.existsSync(shardDir)).toBe(true);
    expect(fs.readdirSync(shardDir).length).toBeGreaterThanOrEqual(639);

    const a = normalizeSanskritSandhiAware("रामो नाम जनैश्श्रुत: ।");
    const b = normalizeSanskritSandhiAware("रामो नाम जनैश्श्रुत");
    expect(a).toBe(b);

    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();
    const s8 = detail!.shlokas.find((s) => s.shlokaNumber === 8);
    expect(s8).toBeDefined();
    const matched = findVerifiedTeluguForUploadedShloka(1, 1, 8, s8!.originalSanskrit);
    expect(matched).not.toBeNull();
    expect(matched!.teluguExplanation).toContain("ఇక్ష్వాకు మహారాజు వంశంలో");
  });
});
