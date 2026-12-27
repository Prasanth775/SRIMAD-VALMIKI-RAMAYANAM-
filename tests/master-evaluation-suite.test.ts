import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { analyzeMorpheme, normalizeSanskritDevanagari } from "../lib/translation/sanskrit-morphology";
import { reconstructAnvaya } from "../lib/translation/anvaya-parser";
import { generateEnglishSentence, generateTeluguSentence } from "../lib/translation/sentence-generator";
import { translateLocally } from "../lib/translation/translation-engine";
import { getShlokaTranslation } from "../lib/translation/shlokaTranslator";
import { evaluateTranslationQuality } from "../lib/translation/translation-quality";

describe("Master Local Valmiki Ramayana Translation Evaluation", () => {
  it("verifies Sanskrit morphology, sandhi/samasa, Vibhakti/Karaka, Anvaya, and Telugu/English generation", () => {
    const teLex = { "राम": "శ్రీరాముడు", "सत्य": "సత్యము", "धर्म": "ధర్మము", "वन": "వనము" };
    const m1 = analyzeMorpheme("रामो", teLex);
    expect(m1.resolved).toBe(true);
    expect(m1.sandhiType).toBe("visarga");
    expect(m1.karaka).toBe("karta");

    const m2 = analyzeMorpheme("धर्मस्य", teLex);
    expect(m2.resolved).toBe(true);
    expect(m2.karaka).toBe("sambandha");

    const m3 = analyzeMorpheme("वनम्", teLex);
    expect(m3.resolved).toBe(true);
    expect(m3.karaka).toBe("karma");

    const m4 = analyzeMorpheme("गच्छति", teLex);
    expect(m4.resolved).toBe(true);
    expect(m4.karaka).toBe("kriya");

    const anvaya = reconstructAnvaya([m3, m4, m1]);
    expect(anvaya.hasSubjectOrNominal).toBe(true);
    expect(anvaya.hasPredicateOrVerb).toBe(true);
    expect(anvaya.orderedTokens[0].surfaceToken).toBe("रामो");
    expect(anvaya.orderedTokens[anvaya.orderedTokens.length - 1].surfaceToken).toBe("गच्छति");

    const teSent = generateTeluguSentence(anvaya);
    expect(teSent).toContain("శ్రీరాముడు");
    expect(teSent).toContain("వనమును");
    expect(teSent).toContain("వెళుతున్నాడు");

    const enSent = generateEnglishSentence(anvaya);
    expect(enSent.toLowerCase()).toContain("goes");
    expect(normalizeSanskritDevanagari("रामः गच्छति ॥१-१-१॥")).toBe("रामः गच्छति");
  });

  it("evaluates 35 genuinely unseen shlokas (5 per Kanda) with zero data leakage and writes evaluation report", async () => {
    const unseen35: Array<[number, number, number]> = [
      // Bala Kanda (5)
      [1, 1, 10], [1, 2, 3], [1, 5, 1], [1, 10, 1], [1, 15, 1],
      // Ayodhya Kanda (5)
      [2, 1, 1], [2, 2, 1], [2, 10, 1], [2, 15, 1], [2, 25, 1],
      // Aranya Kanda (5)
      [3, 1, 1], [3, 5, 1], [3, 15, 2], [3, 20, 1], [3, 30, 1],
      // Kishkindha Kanda (5)
      [4, 2, 1], [4, 10, 1], [4, 20, 1], [4, 25, 1], [4, 40, 1],
      // Sundara Kanda (5)
      [5, 2, 1], [5, 10, 1], [5, 20, 1], [5, 30, 1], [5, 40, 1],
      // Yuddha Kanda (5)
      [6, 1, 1], [6, 5, 1], [6, 10, 1], [6, 20, 1], [6, 30, 1],
      // Uttara Kanda (5)
      [7, 1, 1], [7, 5, 1], [7, 10, 1], [7, 20, 1], [7, 30, 1],
    ];

    // Ensure zero leakage from the 57 approved reference verses
    for (const [k, s, v] of unseen35) {
      expect(getShlokaTranslation(k, s, v, "te").status).not.toBe("approved");
    }

    const heapBefore = process.memoryUsage().heapUsed;
    const startMs = Date.now();

    const perKanda: Record<number, Record<string, number>> = {};
    const teTotals: Record<string, number> = {
      APPROVED: 0,
      GENERATED: 0,
      PENDING_REVIEW: 0,
      PARTIAL: 0,
      UNAVAILABLE: 0,
    };
    const enTotals: Record<string, number> = { ...teTotals };
    const sampleRows: string[] = [];

    for (const [k, s, v] of unseen35) {
      if (!perKanda[k]) {
        perKanda[k] = { GENERATED: 0, PENDING_REVIEW: 0, PARTIAL: 0, UNAVAILABLE: 0 };
      }
      const teRes = await translateLocally({
        sourceText: "",
        targetLanguage: "te",
        contentType: "shloka",
        coordinate: { kanda: k, sarga: s, shloka: v },
        bypassCache: true,
      });
      const enRes = await translateLocally({
        sourceText: "",
        targetLanguage: "en",
        contentType: "shloka",
        coordinate: { kanda: k, sarga: s, shloka: v },
        bypassCache: true,
      });

      teTotals[teRes.status]++;
      enTotals[enRes.status]++;
      perKanda[k][teRes.status] = (perKanda[k][teRes.status] || 0) + 1;

      if (v === 1 && (s === 1 || s === 2)) {
        sampleRows.push(
          `| ${k}.${s}.${v} | ${teRes.status} | ${enRes.status} | ${teRes.availableWordMeanings.length} | ${teRes.unresolvedTerms.length} |`
        );
      }
    }

    const elapsedMs = Date.now() - startMs;
    const heapDeltaMb = Number(
      ((process.memoryUsage().heapUsed - heapBefore) / (1024 * 1024)).toFixed(2)
    );

    // Reference evaluation on 3.50.12
    const refTe = await translateLocally({
      sourceText: "",
      targetLanguage: "te",
      contentType: "shloka",
      coordinate: { kanda: 3, sarga: 50, shloka: 12 },
      bypassCache: true,
    });
    const refQuality = evaluateTranslationQuality({
      translatedText: refTe.translatedText,
      targetLanguage: "te",
      status: refTe.status,
      unresolvedTerms: refTe.unresolvedTerms,
    });
    expect(refQuality.isComplete).toBe(true);

    const reportLines = [
      `# Master Local Translation System — Evaluation Report`,
      ``,
      `- **Unseen Shlokas Evaluated**: ${unseen35.length} (5 per Kanda across all 7 Kandas; 0 overlap with 57 approved verses)`,
      `- **Telugu Results**: APPROVED=${teTotals.APPROVED}, GENERATED=${teTotals.GENERATED}, PENDING_REVIEW=${teTotals.PENDING_REVIEW}, PARTIAL=${teTotals.PARTIAL}, UNAVAILABLE=${teTotals.UNAVAILABLE}`,
      `- **English Results**: APPROVED=${enTotals.APPROVED}, GENERATED=${enTotals.GENERATED}, PENDING_REVIEW=${enTotals.PENDING_REVIEW}, PARTIAL=${enTotals.PARTIAL}, UNAVAILABLE=${enTotals.UNAVAILABLE}`,
      `- **Runtime**: ${elapsedMs} ms total (~${Math.round(elapsedMs / (unseen35.length * 2))} ms/request)`,
      `- **Heap Delta**: ${heapDeltaMb} MB`,
      ``,
      `## Per-Kanda Telugu Breakdown (Unseen Set)`,
      `| Kanda | GENERATED | PENDING_REVIEW | PARTIAL | UNAVAILABLE |`,
      `|---|---|---|---|---|`,
      ...Object.entries(perKanda).map(
        ([k, c]) => `| Kanda ${k} | ${c.GENERATED} | ${c.PENDING_REVIEW} | ${c.PARTIAL} | ${c.UNAVAILABLE} |`
      ),
      ``,
      `## Representative Unseen Samples (All 7 Kandas)`,
      `| Coordinate | Telugu Status | English Status | Resolved Words | Unresolved Words |`,
      `|---|---|---|---|---|`,
      ...sampleRows,
    ];

    fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
    fs.writeFileSync(
      path.join(process.cwd(), "reports", "master_translation_evaluation.md"),
      reportLines.join("\n"),
      "utf8"
    );

    expect(elapsedMs).toBeLessThan(20000);
  });
});
