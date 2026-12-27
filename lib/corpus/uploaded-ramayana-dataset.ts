import fs from "node:fs";
import path from "node:path";

export interface UploadedSourceRecord {
  kanda: string;
  sarga: number;
  shloka: number;
  shloka_text: string;
  transliteration?: string | null;
  translation?: string | null;
  explanation?: string | null;
  comments?: string | null;
}

export interface UploadedKandaIndex {
  kandaNumber: number;
  slug: string;
  dirName: string;
  kandaFileName: string;
  name: string;
  sargaCount: number;
  shlokaCount: number;
  withTranslationCount: number;
  withExplanationCount: number;
  withBothCount: number;
  duplicateCoordinateCount: number;
  sargas: Array<{ sargaNumber: number; fileName: string; shlokaCount: number }>;
}

export interface UploadedShlokaItem {
  index: number;
  stableId: string;
  recordId: string;
  kandaNumber: number;
  kandaName: string;
  sargaNumber: number;
  shlokaNumber: number;
  shlokaText: string;
  transliteration: string | null;
  translation: string | null;
  explanation: string | null;
  comments: string | null;
  canonicalMatched: boolean;
  matchStatusLabel: "Canonical Matched" | "Uploaded Source (Pending Match)";
}

const DATASET_DATA_DIR = path.join(
  process.cwd(),
  "data",
  "translations",
  "Valmiki_Ramayan_Dataset-main",
  "data"
);

const KANDA_SPECS = [
  { num: 1, slug: "bala-kanda", dirName: "01_Bala_Kanda", kandaFileName: "01_Bala_Kanda.json", name: "Bala Kanda" },
  { num: 2, slug: "ayodhya-kanda", dirName: "02_Ayodhya_Kanda", kandaFileName: "02_Ayodhya_Kanda.json", name: "Ayodhya Kanda" },
  { num: 3, slug: "aranya-kanda", dirName: "03_Aranya_Kanda", kandaFileName: "03_Aranya_Kanda.json", name: "Aranya Kanda" },
  { num: 4, slug: "kishkindha-kanda", dirName: "04_Kishkindha_Kanda", kandaFileName: "04_Kishkindha_Kanda.json", name: "Kishkindha Kanda" },
  { num: 5, slug: "sundara-kanda", dirName: "05_Sundara_Kanda", kandaFileName: "05_Sundara_Kanda.json", name: "Sundara Kanda" },
  { num: 6, slug: "yuddha-kanda", dirName: "06_Yuddha_Kanda", kandaFileName: "06_Yuddha_Kanda.json", name: "Yuddha Kanda" },
  { num: 7, slug: "uttara-kanda", dirName: "07_Uttara_Kanda", kandaFileName: "07_Uttara_Kanda.json", name: "Uttara Kanda" },
];

let cachedKandaIndexes: UploadedKandaIndex[] | null = null;
const cachedSargaItems = new Map<string, UploadedShlokaItem[]>();
let cachedMatchedSourceCoords: Set<string> | null = null;

function getMatchedSourceCoords(): Set<string> {
  if (cachedMatchedSourceCoords) return cachedMatchedSourceCoords;
  const set = new Set<string>();
  try {
    const provPath = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission21-recovered-match-details.json"
    );
    if (fs.existsSync(provPath)) {
      const parsed = JSON.parse(fs.readFileSync(provPath, "utf8")) as {
        sampleMatches?: Array<{ srcCoord: string; category: string }>;
      };
      for (const m of parsed.sampleMatches || []) {
        if (m.category.startsWith("VERIFIED_")) set.add(m.srcCoord);
      }
    }
    const prov22 = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission22-source-provenance.json"
    );
    if (fs.existsSync(prov22)) {
      const parsed22 = JSON.parse(fs.readFileSync(prov22, "utf8")) as {
        itemsSample?: Array<{ sourceCoord: string }>;
      };
      for (const item of parsed22.itemsSample || []) {
        if (item.sourceCoord) set.add(item.sourceCoord);
      }
    }
  } catch {
    // Optional provenance index
  }
  cachedMatchedSourceCoords = set;
  return set;
}

export function getUploadedKandaIndexes(): UploadedKandaIndex[] {
  if (cachedKandaIndexes) return cachedKandaIndexes;

  const out: UploadedKandaIndex[] = [];
  for (const spec of KANDA_SPECS) {
    const sargaDir = path.join(DATASET_DATA_DIR, "sargas", spec.dirName);
    const sargaFiles = fs.existsSync(sargaDir)
      ? fs.readdirSync(sargaDir).filter((f) => /^sarga_\d+\.json$/i.test(f)).sort()
      : [];

    const sargas: UploadedKandaIndex["sargas"] = [];
    let shlokaCount = 0;
    let withTranslationCount = 0;
    let withExplanationCount = 0;
    let withBothCount = 0;
    let duplicateCoordinateCount = 0;
    const seenCoords = new Set<string>();

    for (const sf of sargaFiles) {
      const rows = JSON.parse(fs.readFileSync(path.join(sargaDir, sf), "utf8")) as UploadedSourceRecord[];
      const sNum = rows[0]?.sarga ?? Number(sf.replace(/\D/g, ""));
      sargas.push({ sargaNumber: sNum, fileName: sf, shlokaCount: rows.length });
      shlokaCount += rows.length;
      for (const r of rows) {
        const hasT = Boolean(r.translation && r.translation.trim());
        const hasE = Boolean(r.explanation && r.explanation.trim());
        if (hasT) withTranslationCount++;
        if (hasE) withExplanationCount++;
        if (hasT && hasE) withBothCount++;
        const coord = `${spec.num}.${r.sarga}.${r.shloka}`;
        if (seenCoords.has(coord)) duplicateCoordinateCount++;
        seenCoords.add(coord);
      }
    }

    sargas.sort((a, b) => a.sargaNumber - b.sargaNumber);

    out.push({
      kandaNumber: spec.num,
      slug: spec.slug,
      dirName: spec.dirName,
      kandaFileName: spec.kandaFileName,
      name: spec.name,
      sargaCount: sargas.length,
      shlokaCount,
      withTranslationCount,
      withExplanationCount,
      withBothCount,
      duplicateCoordinateCount,
      sargas,
    });
  }

  cachedKandaIndexes = out;
  return out;
}

export function getUploadedSargaShlokas(kandaNum: number, sargaNum: number): UploadedShlokaItem[] | null {
  const cacheKey = `${kandaNum}.${sargaNum}`;
  if (cachedSargaItems.has(cacheKey)) return cachedSargaItems.get(cacheKey)!;

  const spec = KANDA_SPECS.find((s) => s.num === kandaNum);
  if (!spec) return null;

  const kIdx = getUploadedKandaIndexes().find((k) => k.kandaNumber === kandaNum);
  const sMeta = kIdx?.sargas.find((s) => s.sargaNumber === sargaNum);
  if (!sMeta) return null;

  const fp = path.join(DATASET_DATA_DIR, "sargas", spec.dirName, sMeta.fileName);
  if (!fs.existsSync(fp)) return null;

  const rows = JSON.parse(fs.readFileSync(fp, "utf8")) as UploadedSourceRecord[];
  const matchedSet = getMatchedSourceCoords();

  const items: UploadedShlokaItem[] = rows.map((r, idx) => {
    const coord = `${spec.num}.${r.sarga}.${r.shloka}`;
    const isMatched = matchedSet.has(coord);
    return {
      index: idx,
      stableId: `${coord}#${idx}`,
      recordId: coord,
      kandaNumber: spec.num,
      kandaName: spec.name,
      sargaNumber: r.sarga,
      shlokaNumber: r.shloka,
      shlokaText: r.shloka_text,
      transliteration: r.transliteration ?? null,
      translation: r.translation ?? null,
      explanation: r.explanation ?? null,
      comments: r.comments ?? null,
      canonicalMatched: isMatched,
      matchStatusLabel: isMatched ? "Canonical Matched" : "Uploaded Source (Pending Match)",
    };
  });

  cachedSargaItems.set(cacheKey, items);
  return items;
}
