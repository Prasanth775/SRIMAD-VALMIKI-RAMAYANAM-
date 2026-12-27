import completeTranslationsData from "@/data/stotras/complete-translations.json";
import type { StotraBook, StotraItem, StotraSection } from "./types";

interface JsonVerse {
  verseIndex: number;
  originalLines: string[];
  translations: Record<string, string>;
}

interface JsonSection {
  sectionIndex: number;
  label: string;
  labelTranslations?: Record<string, string>;
  verses: JsonVerse[];
}

interface JsonStotra {
  bookId: "rama" | "hanuman";
  id: string;
  number: number;
  titles: Record<string, string>;
  sections: JsonSection[];
}

interface CompleteTranslationsFile {
  languages: string[];
  books: {
    rama: JsonStotra[];
    hanuman: JsonStotra[];
  };
}

const DATA = completeTranslationsData as CompleteTranslationsFile;

export function enrichStotraWithCompleteTranslations(stotra: StotraItem, bookId: "rama" | "hanuman"): StotraItem {
  const jsonBook = DATA.books[bookId] ?? [];
  const match = jsonBook.find((j) => j.id === stotra.id);
  if (!match) return stotra;

  const completeTranslations: Partial<Record<string, StotraSection[]>> = {};
  const mergedTranslations = { ...stotra.translations };

  for (const lang of DATA.languages) {
    const translatedSections: StotraSection[] = match.sections.map((sec) => ({
      label: sec.labelTranslations?.[lang] ?? sec.label,
      labelTe: sec.labelTranslations?.te ?? sec.label,
      lines: sec.verses.map((v) => v.translations[lang] ?? ""),
    }));
    completeTranslations[lang] = translatedSections;

    const existing = mergedTranslations[lang];
    const title = match.titles[lang] ?? existing?.title ?? stotra.titleEn;
    mergedTranslations[lang] = {
      title,
      summary: existing?.summary ?? "",
    };
  }

  return {
    ...stotra,
    translations: mergedTranslations,
    completeTranslations,
  };
}

export function getEnrichedStotraBook(book: StotraBook): StotraBook {
  return {
    ...book,
    stotras: book.stotras.map((s) => enrichStotraWithCompleteTranslations(s, book.id)),
  };
}
