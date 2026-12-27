export type StotraBookId = "rama" | "hanuman";

export type StotraReadingMode = "original" | "translation" | "transliteration";

export interface StotraSection {
  /** Optional section label such as Dhyanam, Kavacham, Phalashruti, Doha, etc. */
  label?: string;
  /** Optional Telugu section label */
  labelTe?: string;
  /** Exact lines/verses in Telugu script from the uploaded PDF (or complete translated lines when in completeTranslations) */
  lines: string[];
}

export interface StotraTranslationEntry {
  title: string;
  summary: string;
  meaningLines?: string[];
}

export interface StotraItem {
  id: string;
  number: number;
  titleTe: string;
  titleEn: string;
  subtitleEn: string;
  subtitleTe: string;
  traditionEn: string;
  traditionTe: string;
  sections: StotraSection[];
  /** Verified overview metadata (title + summary) keyed by language code */
  translations: Partial<Record<string, StotraTranslationEntry>>;
  /** Complete verse-by-verse verified translations keyed by language code */
  completeTranslations?: Partial<Record<string, StotraSection[]>>;
}

export interface StotraBook {
  id: StotraBookId;
  routePath: string;
  titleEn: string;
  titleTe: string;
  subtitleEn: string;
  subtitleTe: string;
  coverDescriptionEn: string;
  coverDescriptionTe: string;
  sourceNoteEn: string;
  sourceNoteTe: string;
  stotras: StotraItem[];
}
