import fs from "node:fs";
import path from "node:path";
import type { BilingualSemanticRecord, TeluguSemanticRecord } from "./types";

const KANDA_OUT_FILES: Record<number, string> = {
  1: "1_balakanda.json",
  2: "2_ayodhyakanda.json",
  3: "3_aranyakanda.json",
  4: "4_kishkindhakanda.json",
  5: "5_sundarakanda.json",
  6: "6_yuddhakanda.json",
  7: "7_uttarakanda.json",
};

const kandaCache = new Map<number, Record<string, TeluguSemanticRecord>>();
const kandaMtimeCache = new Map<number, number>();
const bilingualKandaCache = new Map<number, Record<string, BilingualSemanticRecord>>();
const bilingualMtimeCache = new Map<number, number>();

const ACCEPTABLE_OUTPUT_TYPES = new Set(["EXACT_SEMANTIC", "THEMATIC", "PARTIAL"]);

export function getOfflineTeluguSemanticMeaning(
  kaanda: number,
  sarga: number,
  shloka: number
): TeluguSemanticRecord | null {
  const records = loadKandaSemanticRecords(kaanda);
  if (!records) return null;
  const coord = `${kaanda}.${sarga}.${shloka}`;
  const rec = records[coord];
  if (!rec || !ACCEPTABLE_OUTPUT_TYPES.has(rec.outputType) || !rec.teluguSemanticMeaning?.trim()) {
    return null;
  }
  return rec;
}

export function getSargaOfflineTeluguSemanticMeanings(
  kaanda: number,
  sarga: number
): Record<string, TeluguSemanticRecord> {
  const records = loadKandaSemanticRecords(kaanda);
  if (!records) return {};
  const prefix = `${kaanda}.${sarga}.`;
  const out: Record<string, TeluguSemanticRecord> = {};
  for (const [coord, rec] of Object.entries(records)) {
    if (
      coord.startsWith(prefix) &&
      ACCEPTABLE_OUTPUT_TYPES.has(rec.outputType) &&
      rec.teluguSemanticMeaning?.trim()
    ) {
      out[coord] = rec;
    }
  }
  return out;
}

export function getOfflineBilingualMeaning(
  kaanda: number,
  sarga: number,
  shloka: number
): BilingualSemanticRecord | null {
  const records = loadKandaBilingualRecords(kaanda);
  if (!records) return null;
  const coord = `${kaanda}.${sarga}.${shloka}`;
  const rec = records[coord];
  if (!rec) return null;
  const hasEn = Boolean(rec.englishOutputType && rec.englishMeaning?.trim());
  const hasTe = Boolean(rec.teluguOutputType && rec.teluguMeaning?.trim());
  if (!hasEn && !hasTe) return null;
  return rec;
}

export function getSargaOfflineBilingualMeanings(
  kaanda: number,
  sarga: number
): Record<string, BilingualSemanticRecord> {
  const records = loadKandaBilingualRecords(kaanda);
  if (!records) return {};
  const prefix = `${kaanda}.${sarga}.`;
  const out: Record<string, BilingualSemanticRecord> = {};
  for (const [coord, rec] of Object.entries(records)) {
    if (!coord.startsWith(prefix)) continue;
    const hasEn = Boolean(rec.englishOutputType && rec.englishMeaning?.trim());
    const hasTe = Boolean(rec.teluguOutputType && rec.teluguMeaning?.trim());
    if (hasEn || hasTe) {
      out[coord] = rec;
    }
  }
  return out;
}

function loadKandaBilingualRecords(kaanda: number): Record<string, BilingualSemanticRecord> | null {
  const file = KANDA_OUT_FILES[kaanda];
  if (!file) return null;

  const fullPath = path.join(process.cwd(), "data", "valmiki-bilingual-semantic", file);
  if (!fs.existsSync(fullPath)) return null;
  try {
    const mtime = fs.statSync(fullPath).mtimeMs;
    if (!bilingualKandaCache.has(kaanda) || bilingualMtimeCache.get(kaanda) !== mtime) {
      const parsed = JSON.parse(fs.readFileSync(fullPath, "utf-8"));
      bilingualKandaCache.set(kaanda, (parsed?.records as Record<string, BilingualSemanticRecord>) || {});
      bilingualMtimeCache.set(kaanda, mtime);
    }
  } catch {
    return null;
  }

  return bilingualKandaCache.get(kaanda) || null;
}

function loadKandaSemanticRecords(kaanda: number): Record<string, TeluguSemanticRecord> | null {
  const file = KANDA_OUT_FILES[kaanda];
  if (!file) return null;

  const fullPath = path.join(process.cwd(), "data", "valmiki-telugu-semantic", file);
  if (!fs.existsSync(fullPath)) return null;
  const mtime = fs.statSync(fullPath).mtimeMs;
  if (!kandaCache.has(kaanda) || kandaMtimeCache.get(kaanda) !== mtime) {
    const parsed = JSON.parse(fs.readFileSync(fullPath, "utf-8"));
    kandaCache.set(kaanda, parsed.records || {});
    kandaMtimeCache.set(kaanda, mtime);
  }

  return kandaCache.get(kaanda)!;
}
