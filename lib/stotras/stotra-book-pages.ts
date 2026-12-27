import type { StotraBook, StotraItem } from "./types";

export type StotraBookPage =
  | {
      pageNumber: number;
      kind: "title";
      book: StotraBook;
    }
  | {
      pageNumber: number;
      kind: "toc";
      book: StotraBook;
      tocEntries: Array<{
        stotra: StotraItem;
        startPage: number;
      }>;
    }
  | {
      pageNumber: number;
      kind: "stotra";
      book: StotraBook;
      stotra: StotraItem;
      sectionLabel?: string;
      sectionLabelTe?: string;
      lines: string[];
      originalLines?: string[];
      partIndex: number;
      totalPartsForStotra: number;
      isFirstPageOfStotra: boolean;
      isCompleteTranslation: boolean;
    };

export interface BuiltStotraBook {
  book: StotraBook;
  pages: StotraBookPage[];
  stotraStartPages: Record<string, number>;
}

const MAX_LINES_PER_BOOK_PAGE = 20;

function splitLinesIntoChunks(lines: string[], maxLines: number): string[][] {
  if (lines.length <= maxLines) return [lines];
  const chunks: string[][] = [];
  let current: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (current.length === 0 && line.trim() === "") continue;
    current.push(line);

    if (current.length >= maxLines) {
      let brokeCleanly = false;
      for (let lookahead = 1; lookahead <= 3 && i + lookahead < lines.length; lookahead++) {
        if (lines[i + lookahead].trim() === "") {
          for (let k = 1; k <= lookahead; k++) {
            current.push(lines[i + k]);
          }
          i += lookahead;
          brokeCleanly = true;
          break;
        }
      }
      chunks.push(current);
      current = [];
      if (brokeCleanly) continue;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

export function buildStotraBookPages(
  book: StotraBook,
  translationLang: string = "original"
): BuiltStotraBook {
  const stotraStartPages: Record<string, number> = {};
  const rawStotraPages: Array<
    Omit<
      Extract<StotraBookPage, { kind: "stotra" }>,
      "pageNumber" | "partIndex" | "totalPartsForStotra" | "isFirstPageOfStotra"
    > & { stotraId: string }
  > = [];

  let nextPageNumber = 3;

  for (const stotra of book.stotras) {
    stotraStartPages[stotra.id] = nextPageNumber;
    const translatedSections =
      translationLang !== "original"
        ? stotra.completeTranslations?.[translationLang]
        : undefined;
    const isCompleteTranslation = Boolean(translatedSections && translatedSections.length > 0);
    const activeSections = isCompleteTranslation ? translatedSections! : stotra.sections;

    const stotraChunks: Array<{
      sectionLabel?: string;
      sectionLabelTe?: string;
      lines: string[];
    }> = [];

    for (const section of activeSections) {
      const chunks = splitLinesIntoChunks(section.lines, MAX_LINES_PER_BOOK_PAGE);
      for (const chunk of chunks) {
        stotraChunks.push({
          sectionLabel: section.label,
          sectionLabelTe: section.labelTe,
          lines: chunk,
        });
      }
    }

    const originalChunks: string[][] = [];
    if (isCompleteTranslation) {
      for (const section of stotra.sections) {
        const chunks = splitLinesIntoChunks(section.lines, MAX_LINES_PER_BOOK_PAGE);
        for (const chunk of chunks) {
          originalChunks.push(chunk);
        }
      }
    }

    stotraChunks.forEach((chunk, chunkIdx) => {
      let matchedOriginalLines: string[] | undefined;
      if (isCompleteTranslation && originalChunks.length > 0) {
        if (originalChunks.length === stotraChunks.length) {
          matchedOriginalLines = originalChunks[chunkIdx];
        } else {
          const start = Math.floor((chunkIdx * originalChunks.length) / stotraChunks.length);
          const end = Math.floor(((chunkIdx + 1) * originalChunks.length) / stotraChunks.length);
          if (end > start) {
            matchedOriginalLines = originalChunks.slice(start, end).flat();
          } else {
            matchedOriginalLines =
              originalChunks[Math.min(chunkIdx, originalChunks.length - 1)];
          }
        }
      }

      rawStotraPages.push({
        kind: "stotra",
        book,
        stotra,
        stotraId: stotra.id,
        sectionLabel: chunk.sectionLabel,
        sectionLabelTe: chunk.sectionLabelTe,
        lines: chunk.lines,
        originalLines: matchedOriginalLines,
        isCompleteTranslation,
      });
      nextPageNumber++;
    });
  }

  const tocEntries = book.stotras.map((stotra) => ({
    stotra,
    startPage: stotraStartPages[stotra.id],
  }));

  const pages: StotraBookPage[] = [
    { pageNumber: 1, kind: "title", book },
    { pageNumber: 2, kind: "toc", book, tocEntries },
  ];

  const counts = new Map<string, number>();
  for (const p of rawStotraPages) {
    counts.set(p.stotraId, (counts.get(p.stotraId) ?? 0) + 1);
  }
  const seen = new Map<string, number>();

  rawStotraPages.forEach((p, idx) => {
    const partIndex = (seen.get(p.stotraId) ?? 0) + 1;
    seen.set(p.stotraId, partIndex);
    const totalPartsForStotra = counts.get(p.stotraId) ?? 1;

    pages.push({
      pageNumber: idx + 3,
      kind: "stotra",
      book: p.book,
      stotra: p.stotra,
      sectionLabel: p.sectionLabel,
      sectionLabelTe: p.sectionLabelTe,
      lines: p.lines,
      originalLines: p.originalLines,
      partIndex,
      totalPartsForStotra,
      isFirstPageOfStotra: partIndex === 1,
      isCompleteTranslation: p.isCompleteTranslation,
    });
  });

  return {
    book,
    pages,
    stotraStartPages,
  };
}
