import fs from "node:fs";
import path from "node:path";

export type TatparyaLanguage = "en" | "te";
export type TatparyaStatus = "VERIFIED" | "NEEDS_REVIEW" | "PENDING";

export interface ShlokaTatparyaRecord {
  kanda: number;
  sarga: number;
  shloka: number;
  coordinate: string;
  language: TatparyaLanguage;
  status: TatparyaStatus;
  tatparya: string;
  source: string;
}

export interface KandaTatparyaPack {
  schemaVersion: number;
  kandaNumber: number;
  kandaName: string;
  language: TatparyaLanguage;
  totalUniqueCoordinates: number;
  verifiedCount: number;
  needsReviewCount: number;
  pendingCount: number;
  records: Record<string, ShlokaTatparyaRecord>;
}

const KANDA_SLUGS: Record<number, string> = {
  1: "bala-kanda",
  2: "ayodhya-kanda",
  3: "aranya-kanda",
  4: "kishkindha-kanda",
  5: "sundara-kanda",
  6: "yuddha-kanda",
  7: "uttara-kanda",
};

const packCache = new Map<string, KandaTatparyaPack | null>();

function loadKandaTatparyaPack(lang: TatparyaLanguage, kanda: number): KandaTatparyaPack | null {
  const slug = KANDA_SLUGS[kanda];
  if (!slug) return null;
  const key = `${lang}:${kanda}`;
  if (packCache.has(key)) return packCache.get(key) ?? null;

  const filePath = path.join(process.cwd(), "data", "shloka-tatparya", lang, `${kanda}_${slug}.json`);
  if (!fs.existsSync(filePath)) {
    packCache.set(key, null);
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as KandaTatparyaPack;
    packCache.set(key, parsed);
    return parsed;
  } catch {
    packCache.set(key, null);
    return null;
  }
}

export function getShlokaTatparya(
  kanda: number,
  sarga: number,
  shloka: number,
  lang: TatparyaLanguage
): ShlokaTatparyaRecord {
  const coord = `${kanda}.${sarga}.${shloka}`;
  const pack = loadKandaTatparyaPack(lang, kanda);
  const rec = pack?.records?.[coord];
  if (rec) return rec;
  return {
    kanda,
    sarga,
    shloka,
    coordinate: coord,
    language: lang,
    status: "PENDING",
    tatparya: "",
    source: "pending_verification",
  };
}

export function getSargaTatparya(
  kanda: number,
  sarga: number,
  lang: TatparyaLanguage
): Record<string, ShlokaTatparyaRecord> {
  const pack = loadKandaTatparyaPack(lang, kanda);
  if (!pack) return {};
  const result: Record<string, ShlokaTatparyaRecord> = {};
  for (const [coord, rec] of Object.entries(pack.records)) {
    if (rec.sarga === sarga) {
      result[coord] = rec;
    }
  }
  return result;
}
