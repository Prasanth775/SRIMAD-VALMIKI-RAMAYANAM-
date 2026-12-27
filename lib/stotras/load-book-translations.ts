import type { SupportedLanguage } from "@/lib/i18n/languages";
import type { StotraBook, StotraBookId, StotraSection } from "./types";

export interface SplitBookTranslationEntry {
  title: string;
  sections: StotraSection[];
}

export interface SplitBookTranslationPayload {
  bookId: StotraBookId;
  lang: SupportedLanguage;
  stotras: Record<string, SplitBookTranslationEntry>;
}

const LOADED_BOOK_TRANSLATIONS = new Map<string, SplitBookTranslationPayload>();

const RAMA_LOADERS: Partial<
  Record<SupportedLanguage, () => Promise<{ default: SplitBookTranslationPayload }>>
> = {
  en: () => import("@/data/stotras/split/rama/en.json") as Promise<{ default: SplitBookTranslationPayload }>,
  te: () => import("@/data/stotras/split/rama/te.json") as Promise<{ default: SplitBookTranslationPayload }>,
  hi: () => import("@/data/stotras/split/rama/hi.json") as Promise<{ default: SplitBookTranslationPayload }>,
  ta: () => import("@/data/stotras/split/rama/ta.json") as Promise<{ default: SplitBookTranslationPayload }>,
  kn: () => import("@/data/stotras/split/rama/kn.json") as Promise<{ default: SplitBookTranslationPayload }>,
  bn: () => import("@/data/stotras/split/rama/bn.json") as Promise<{ default: SplitBookTranslationPayload }>,
  mr: () => import("@/data/stotras/split/rama/mr.json") as Promise<{ default: SplitBookTranslationPayload }>,
  gu: () => import("@/data/stotras/split/rama/gu.json") as Promise<{ default: SplitBookTranslationPayload }>,
  ml: () => import("@/data/stotras/split/rama/ml.json") as Promise<{ default: SplitBookTranslationPayload }>,
  pa: () => import("@/data/stotras/split/rama/pa.json") as Promise<{ default: SplitBookTranslationPayload }>,
};

const HANUMAN_LOADERS: Partial<
  Record<SupportedLanguage, () => Promise<{ default: SplitBookTranslationPayload }>>
> = {
  en: () => import("@/data/stotras/split/hanuman/en.json") as Promise<{ default: SplitBookTranslationPayload }>,
  te: () => import("@/data/stotras/split/hanuman/te.json") as Promise<{ default: SplitBookTranslationPayload }>,
  hi: () => import("@/data/stotras/split/hanuman/hi.json") as Promise<{ default: SplitBookTranslationPayload }>,
  ta: () => import("@/data/stotras/split/hanuman/ta.json") as Promise<{ default: SplitBookTranslationPayload }>,
  kn: () => import("@/data/stotras/split/hanuman/kn.json") as Promise<{ default: SplitBookTranslationPayload }>,
  bn: () => import("@/data/stotras/split/hanuman/bn.json") as Promise<{ default: SplitBookTranslationPayload }>,
  mr: () => import("@/data/stotras/split/hanuman/mr.json") as Promise<{ default: SplitBookTranslationPayload }>,
  gu: () => import("@/data/stotras/split/hanuman/gu.json") as Promise<{ default: SplitBookTranslationPayload }>,
  ml: () => import("@/data/stotras/split/hanuman/ml.json") as Promise<{ default: SplitBookTranslationPayload }>,
  pa: () => import("@/data/stotras/split/hanuman/pa.json") as Promise<{ default: SplitBookTranslationPayload }>,
};

export function getCachedBookTranslations(
  bookId: StotraBookId,
  lang: SupportedLanguage
): SplitBookTranslationPayload | undefined {
  return LOADED_BOOK_TRANSLATIONS.get(`${bookId}:${lang}`);
}

export async function loadBookTranslations(
  bookId: StotraBookId,
  lang: SupportedLanguage
): Promise<SplitBookTranslationPayload | null> {
  const key = `${bookId}:${lang}`;
  const cached = LOADED_BOOK_TRANSLATIONS.get(key);
  if (cached) return cached;

  const loader = bookId === "rama" ? RAMA_LOADERS[lang] : HANUMAN_LOADERS[lang];
  if (!loader) return null;

  const mod = await loader();
  const payload = mod.default;
  LOADED_BOOK_TRANSLATIONS.set(key, payload);
  return payload;
}

export function applyBookTranslationPayload(
  book: StotraBook,
  payload: SplitBookTranslationPayload
): StotraBook {
  return {
    ...book,
    stotras: book.stotras.map((stotra) => {
      const entry = payload.stotras[stotra.id];
      if (!entry) return stotra;

      const existing = stotra.translations[payload.lang];
      return {
        ...stotra,
        translations: {
          ...stotra.translations,
          [payload.lang]: {
            title: entry.title || existing?.title || stotra.titleEn,
            summary: existing?.summary ?? "",
          },
        },
        completeTranslations: {
          ...(stotra.completeTranslations ?? {}),
          [payload.lang]: entry.sections,
        },
      };
    }),
  };
}
