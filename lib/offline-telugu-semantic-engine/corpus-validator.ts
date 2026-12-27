import fs from "node:fs";
import path from "node:path";
import type {
  CorpusValidationSummary,
  RawKandaRow,
  ValidatedShlokaInput,
} from "./types";

export const KANDA_CORPUS_SPECS = [
  { kaanda: 1, name: "Bala Kanda", src: "1_balakanda.json", out: "1_balakanda.json" },
  { kaanda: 2, name: "Ayodhya Kanda", src: "2_ayodhyakanda.json", out: "2_ayodhyakanda.json" },
  { kaanda: 3, name: "Aranya Kanda", src: "3_aranyakanda.json", out: "3_aranyakanda.json" },
  { kaanda: 4, name: "Kishkindha Kanda", src: "4_kishkindhakanda.json", out: "4_kishkindhakanda.json" },
  { kaanda: 5, name: "Sundara Kanda", src: "5_sundarakanda.json", out: "5_sundarakanda.json" },
  { kaanda: 6, name: "Yuddha Kanda", src: "6_yudhhakanda.json", out: "6_yuddhakanda.json" },
  { kaanda: 7, name: "Uttara Kanda", src: "7_uttarakanda.json", out: "7_uttarakanda.json" },
] as const;

export function loadAndValidateOriginalCorpus(root: string = process.cwd()): {
  shlokasByKanda: Map<number, ValidatedShlokaInput[]>;
  summary: CorpusValidationSummary;
} {
  const shlokasByKanda = new Map<number, ValidatedShlokaInput[]>();
  const summary: CorpusValidationSummary = {
    totalRawRows: 0,
    totalUniqueCoordinates: 0,
    duplicateCoordinateCount: 0,
    missingOrInvalidRows: 0,
    unicodeNormalizedCount: 0,
    perKanda: {},
  };

  for (const spec of KANDA_CORPUS_SPECS) {
    const filePath = path.join(root, "data", "ValmikiRamayana", spec.src);
    const rawRows: RawKandaRow[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const seen = new Set<string>();
    const list: ValidatedShlokaInput[] = [];
    let dupCount = 0;

    for (const row of rawRows) {
      summary.totalRawRows++;
      const sarga = Number(row.sarg);
      const shloka = Number(row.shloka);
      const rawText = typeof row.text === "string" ? row.text : "";
      if (!Number.isInteger(sarga) || !Number.isInteger(shloka) || !rawText.trim()) {
        summary.missingOrInvalidRows++;
        continue;
      }

      const coord = `${spec.kaanda}.${sarga}.${shloka}`;
      if (seen.has(coord)) {
        dupCount++;
        summary.duplicateCoordinateCount++;
        continue;
      }
      seen.add(coord);

      const nfcText = rawText.normalize("NFC");
      if (nfcText !== rawText) summary.unicodeNormalizedCount++;

      list.push({
        kaanda: spec.kaanda,
        kandaName: spec.name,
        sarga,
        shloka,
        coordinate: coord,
        sourceSanskrit: rawText,
      });
      summary.totalUniqueCoordinates++;
    }

    shlokasByKanda.set(spec.kaanda, list);
    summary.perKanda[String(spec.kaanda)] = {
      kandaName: spec.name,
      rawRows: rawRows.length,
      uniqueCoordinates: list.length,
      duplicateRows: dupCount,
    };
  }

  return { shlokasByKanda, summary };
}
