import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { detectTextLanguage } from "../lib/translation/language-detection";
import { translateLocally } from "../lib/translation/translation-engine";
import { evaluateTranslationQuality } from "../lib/translation/translation-quality";
import {
  clearUniversalTranslationCache,
  getUniversalCacheSize,
} from "../lib/translation/translation-cache";
import { getDailyInspirationByDate } from "../lib/daily/daily-inspiration";
import { getShlokaTranslation } from "../lib/translation/shlokaTranslator";

describe("Universal Local Multilingual Translation Engine (Phases 7-8)", () => {
  beforeEach(() => {
    clearUniversalTranslationCache();
  });

  it("detects Sanskrit, Telugu, and English scripts accurately", () => {
    expect(detectTextLanguage("धर्मक्षेत्रे कुरुक्षेत्रे ॥१-१-१॥").language).toBe("sa");
    expect(detectTextLanguage("కోరికలే స్వభావంగా కలిగిన వ్యక్తిలో").language).toBe("te");
    expect(detectTextLanguage("Do not let distractions shrink your focus.").language).toBe("en");
  });

  it("translates Sanskrit shloka 3.50.12 into complete Telugu and English independently with APPROVED status", async () => {
    const te = await translateLocally({
      sourceText: "काम स्वभावो यः सः असौ न शक्यः तम् प्रमार्जितुम् ।",
      targetLanguage: "te",
      contentType: "shloka",
      coordinate: { kanda: 3, sarga: 50, shloka: 12 },
    });
    expect(te.status).toBe("APPROVED");
    expect(te.translatedText).toContain("కోరికలే స్వభావంగా కలిగిన");
    expect(te.unresolvedTerms.length).toBe(0);

    const en = await translateLocally({
      sourceText: "काम स्वभावो यः सः असौ न शक्यः तम् प्रमार्जितुम् ।",
      targetLanguage: "en",
      contentType: "shloka",
      coordinate: { kanda: 3, sarga: 50, shloka: 12 },
    });
    expect(en.status).toBe("APPROVED");
    expect(en.translatedText).toContain("wicked-minded");

    const qTe = evaluateTranslationQuality({
      translatedText: te.translatedText,
      targetLanguage: "te",
      status: te.status,
      unresolvedTerms: te.unresolvedTerms,
    });
    expect(qTe.isValidScript).toBe(true);
    expect(qTe.isComplete).toBe(true);
    expect(qTe.hasLanguageLeakage).toBe(false);
    expect(qTe.qualityScore).toBeGreaterThanOrEqual(0.9);
  });

  it("translates English <-> Telugu Daily Life Lessons and Ramayana stories via the shared parallel index", async () => {
    const dec13 = getDailyInspirationByDate("2026-12-13");
    const enToTe = await translateLocally({
      sourceText: dec13.practicalApplication,
      sourceLanguage: "en",
      targetLanguage: "te",
      contentType: "life_lesson",
    });
    expect(enToTe.status).toBe("APPROVED");
    expect(enToTe.translatedText).toBe(dec13.teluguGuidance?.practicalApplication);

    // Reverse Telugu -> English lookup
    const teToEn = await translateLocally({
      sourceText: enToTe.translatedText,
      sourceLanguage: "te",
      targetLanguage: "en",
      contentType: "life_lesson",
    });
    expect(teToEn.status).toBe("APPROVED");
    expect(teToEn.translatedText).toBe(dec13.practicalApplication);
  });

  it("honestly returns UNAVAILABLE for unseen English/Telugu prose instead of fabricating", async () => {
    const unseen = await translateLocally({
      sourceText: "This is an arbitrary unseen sentence not in any Ramayana dataset.",
      sourceLanguage: "en",
      targetLanguage: "te",
      contentType: "general",
    });
    expect(unseen.status).toBe("UNAVAILABLE");
    expect(unseen.translatedText).toContain("స్థానిక తెలుగు అనువాదం అందుబాటులో లేదు");
    expect(unseen.unresolvedTerms.length).toBeGreaterThan(0);
  });

  it("caches repeated requests and respects bypassCache", async () => {
    expect(getUniversalCacheSize()).toBe(0);
    const first = await translateLocally({
      sourceText: "रामः सत्यम् धर्मः च",
      sourceLanguage: "sa",
      targetLanguage: "te",
      contentType: "shloka",
    });
    expect(first.status).toBe("GENERATED");
    expect(first.fromCache).toBe(false);
    expect(getUniversalCacheSize()).toBe(1);

    const second = await translateLocally({
      sourceText: "रामः सत्यम् धर्मः च",
      sourceLanguage: "sa",
      targetLanguage: "te",
      contentType: "shloka",
    });
    expect(second.fromCache).toBe(true);
    expect(second.translatedText).toBe(first.translatedText);
  });

  it("validates all 22,681 unique shloka coordinates for lookup handling and honest status classification", () => {
    const teDir = path.join(process.cwd(), "data", "shloka-translations", "te");
    const files = fs.readdirSync(teDir).filter((f) => f.endsWith(".json")).sort();
    let totalChecked = 0;
    let approved = 0;
    let pendingOrExplanatory = 0;
    let unavailable = 0;

    for (const file of files) {
      const pack = JSON.parse(fs.readFileSync(path.join(teDir, file), "utf8"));
      for (const rec of Object.values(pack.records || {}) as Array<{
        kanda: number;
        sarga: number;
        shloka: number;
      }>) {
        const res = getShlokaTranslation(rec.kanda, rec.sarga, rec.shloka, "te");
        totalChecked++;
        expect(res.coordinate).toBe(`${rec.kanda}.${rec.sarga}.${rec.shloka}`);
        if (res.status === "approved") approved++;
        else if (res.status === "explanatory_only" || res.status === "pending_review")
          pendingOrExplanatory++;
        else unavailable++;
      }
    }

    expect(totalChecked).toBe(22681);
    expect(approved).toBeGreaterThanOrEqual(57);
    expect(approved + pendingOrExplanatory + unavailable).toBe(22681);
  });
});
