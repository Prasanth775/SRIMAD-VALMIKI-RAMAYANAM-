import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  auditTranslationCompleteness,
  translateKey,
} from "@/lib/i18n/translations";

const ROOT = process.cwd();

describe("Website-Wide Internationalization (i18n) Audit & Completeness", () => {
  it("achieves 100% key completeness with zero empty values across all 30 registered languages", () => {
    const audit = auditTranslationCompleteness();
    expect(audit.totalKeys).toBe(433);
    expect(audit.languages).toHaveLength(SUPPORTED_LANGUAGES.length);
    for (const entry of audit.languages) {
      expect(entry.missingKeys, `Missing keys for ${entry.code}`).toEqual([]);
      const dict = TRANSLATIONS[entry.code];
      const emptyKeys = Object.entries(dict)
        .filter(([, val]) => typeof val !== "string" || val.trim().length === 0)
        .map(([k]) => k);
      expect(emptyKeys, `Empty keys for ${entry.code}`).toEqual([]);
    }
  });

  it("provides full Telugu & Hindi translations for Kandas, Topics, Search, Popups, and Devotional sections", () => {
    for (const lang of ["te", "hi"] as const) {
      for (let k = 1; k <= 7; k++) {
        expect(TRANSLATIONS[lang][`kanda.${k}.name` as keyof typeof TRANSLATIONS.en]).not.toBe(
          TRANSLATIONS.en[`kanda.${k}.name` as keyof typeof TRANSLATIONS.en]
        );
      }
      for (let t = 1; t <= 30; t++) {
        expect(TRANSLATIONS[lang][`topic.${t}` as keyof typeof TRANSLATIONS.en]).not.toBe(
          TRANSLATIONS.en[`topic.${t}` as keyof typeof TRANSLATIONS.en]
        );
      }
      expect(translateKey(lang, "nav.topics")).not.toBe(TRANSLATIONS.en["nav.topics"]);
      expect(translateKey(lang, "daily.todayLessonHeading")).not.toBe(
        TRANSLATIONS.en["daily.todayLessonHeading"]
      );
      expect(translateKey(lang, "popup.dharmaTitle")).not.toBe(TRANSLATIONS.en["popup.dharmaTitle"]);
    }
  });

  it("wires useI18n across all major UI components and devotional page views", () => {
    const files = [
      "components/GlobalSearchBar.tsx",
      "components/AppSidebar.tsx",
      "components/HomeClient.tsx",
      "components/KandasClient.tsx",
      "components/SargaExplorerClient.tsx",
      "components/ShlokaDetailClient.tsx",
      "components/TopicsClient.tsx",
      "components/DailyInspirationClient.tsx",
      "components/FloatingDharmaPopup.tsx",
      "components/NityaPreranaPopup.tsx",
      "components/VoiceAssistantModal.tsx",
      "components/AnswerSection.tsx",
      "components/SanskritThreeScriptDisplay.tsx",
      "components/DevotionalPagesClient.tsx",
      "app/error.tsx",
    ];

    for (const rel of files) {
      const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(src, `${rel} must import useI18n`).toContain("useI18n");
    }

    const expectedBooks = [
      "The Book of Youth",
      "The Book of Ayodhya",
      "The Book of the Forest",
      "The Book of Kishkindha",
      "The Book of Beauty",
      "The Book of War",
      "The Book of Uttara",
    ];
    expectedBooks.forEach((bookTitle, idx) => {
      expect(TRANSLATIONS.en[`kanda.${idx + 1}.book` as keyof typeof TRANSLATIONS.en]).toBe(bookTitle);
    });
    const kandasClientSrc = fs.readFileSync(path.join(ROOT, "components/KandasClient.tsx"), "utf8");
    expect(kandasClientSrc).toContain("kanda.${kanda.kandaNumber}.book");
  });
});
