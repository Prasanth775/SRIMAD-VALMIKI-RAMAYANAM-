import { describe, it, expect } from "vitest";
import { getShlokaTranslation } from "../lib/translation/shlokaTranslator";
import { translateLocally } from "../lib/translation/translation-engine";
import { getLocalParallelCorpusStats } from "../lib/translation/local-smt-aligner";

describe("Unseen Shlokas Evaluation Across All 7 Kandas", () => {
  it("evaluates 21 genuinely unseen shlokas (3 per Kanda) for Telugu and English without fabricating translations", async () => {
    // 21 coordinates NOT in the 57 approved list
    const unseenCoords: Array<[number, number, number]> = [
      // Bala Kanda
      [1, 1, 10], [1, 2, 3], [1, 5, 1],
      // Ayodhya Kanda
      [2, 1, 1], [2, 2, 1], [2, 10, 1],
      // Aranya Kanda
      [3, 1, 1], [3, 5, 1], [3, 15, 2],
      // Kishkindha Kanda
      [4, 2, 1], [4, 10, 1], [4, 20, 1],
      // Sundara Kanda
      [5, 2, 1], [5, 10, 1], [5, 20, 1],
      // Yuddha Kanda
      [6, 1, 1], [6, 5, 1], [6, 10, 1],
      // Uttara Kanda
      [7, 1, 1], [7, 5, 1], [7, 10, 1],
    ];

    // Confirm none of the 21 are already approved in static packs
    for (const [k, s, v] of unseenCoords) {
      const staticTe = getShlokaTranslation(k, s, v, "te");
      expect(staticTe.status).not.toBe("approved");
    }

    const teCounts: Record<string, number> = {
      APPROVED: 0,
      GENERATED: 0,
      PENDING_REVIEW: 0,
      PARTIAL: 0,
      UNAVAILABLE: 0,
    };
    const enCounts: Record<string, number> = { ...teCounts };
    let totalCoverageSum = 0;
    const startMs = Date.now();

    for (const [k, s, v] of unseenCoords) {
      const teRes = await translateLocally({
        sourceText: "",
        targetLanguage: "te",
        contentType: "shloka",
        coordinate: { kanda: k, sarga: s, shloka: v },
        bypassCache: true,
      });
      expect(["GENERATED", "PENDING_REVIEW", "PARTIAL", "UNAVAILABLE"]).toContain(teRes.status);
      teCounts[teRes.status]++;
      totalCoverageSum += teRes.confidence;

      const enRes = await translateLocally({
        sourceText: "",
        targetLanguage: "en",
        contentType: "shloka",
        coordinate: { kanda: k, sarga: s, shloka: v },
        bypassCache: true,
      });
      expect(["GENERATED", "PENDING_REVIEW", "PARTIAL", "UNAVAILABLE"]).toContain(enRes.status);
      enCounts[enRes.status]++;
    }

    const elapsedMs = Date.now() - startMs;
    const parallelStats = getLocalParallelCorpusStats();
    console.log(
      "21-Unseen-Shlokas Evaluation:",
      JSON.stringify({
        unseenTotal: unseenCoords.length,
        teCounts,
        enCounts,
        avgConfidence: Number((totalCoverageSum / unseenCoords.length).toFixed(3)),
        elapsedMs,
        parallelStats,
      })
    );
    expect(elapsedMs).toBeLessThan(15000);
  });
});
