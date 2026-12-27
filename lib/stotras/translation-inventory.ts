import { AVAILABLE_UI_LANGUAGES, type SupportedLanguage } from "@/lib/i18n/languages";
import { SRI_RAMA_STOTRAS_BOOK } from "./sri-rama-stotras";
import { HANUMAN_STOTRAS_BOOK } from "./hanuman-stotras";
import { getEnrichedStotraBook } from "./load-complete-translations";
import type { StotraBookId } from "./types";

export interface StotraLanguageStatus {
  languageCode: SupportedLanguage;
  englishName: string;
  nativeName: string;
  titleAndSummaryCount: number;
  completeVerseCount: number;
  totalStotras: number;
  missingCompleteStotraIds: string[];
}

export interface BookTranslationInventory {
  bookId: StotraBookId;
  bookTitle: string;
  totalStotras: number;
  languages: StotraLanguageStatus[];
}

export function getStotraTranslationInventory(): BookTranslationInventory[] {
  const books = [
    getEnrichedStotraBook(SRI_RAMA_STOTRAS_BOOK),
    getEnrichedStotraBook(HANUMAN_STOTRAS_BOOK),
  ];

  return books.map((book) => ({
    bookId: book.id,
    bookTitle: book.titleEn,
    totalStotras: book.stotras.length,
    languages: AVAILABLE_UI_LANGUAGES.map((lang) => {
      let titleAndSummaryCount = 0;
      let completeVerseCount = 0;
      const missingCompleteStotraIds: string[] = [];

      for (const stotra of book.stotras) {
        const hasSummary = Boolean(stotra.translations[lang.code]?.title && stotra.translations[lang.code]?.summary);
        if (hasSummary) titleAndSummaryCount++;

        const hasComplete = Boolean(
          stotra.completeTranslations?.[lang.code] &&
            stotra.completeTranslations[lang.code]!.length > 0
        );
        if (hasComplete) {
          completeVerseCount++;
        } else {
          missingCompleteStotraIds.push(stotra.id);
        }
      }

      return {
        languageCode: lang.code,
        englishName: lang.englishName,
        nativeName: lang.nativeName,
        titleAndSummaryCount,
        completeVerseCount,
        totalStotras: book.stotras.length,
        missingCompleteStotraIds,
      };
    }),
  }));
}
