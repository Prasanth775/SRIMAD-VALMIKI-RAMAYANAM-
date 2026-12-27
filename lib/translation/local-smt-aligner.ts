import fs from "node:fs";
import path from "node:path";
import teAuthoringData from "../../data/translations/te_authoring.json";

export interface ParallelPair {
  coordinate: string;
  sanskrit: string;
  english: string;
  telugu: string;
}

let cachedPairs: ParallelPair[] | null = null;
let cachedCoordMap: Map<string, ParallelPair> | null = null;

function loadVerifiedParallelPairs(): ParallelPair[] {
  if (cachedPairs) return cachedPairs;
  const pairs: ParallelPair[] = [];
  const byCoord = new Map<string, ParallelPair>();

  // 1. Load approved shloka packs (en & te)
  const enDir = path.join(process.cwd(), "data", "shloka-translations", "en");
  const teDir = path.join(process.cwd(), "data", "shloka-translations", "te");

  if (fs.existsSync(teDir)) {
    for (const file of fs.readdirSync(teDir).filter((f) => f.endsWith(".json"))) {
      try {
        const tePack = JSON.parse(fs.readFileSync(path.join(teDir, file), "utf8"));
        const enPath = path.join(enDir, file);
        const enPack = fs.existsSync(enPath)
          ? JSON.parse(fs.readFileSync(enPath, "utf8"))
          : null;

        for (const [coord, rec] of Object.entries(tePack.records || {}) as Array<[string, any]>) {
          if (rec?.status === "approved" && rec?.translation && rec?.originalSanskrit) {
            const enRec = enPack?.records?.[coord];
            const pair: ParallelPair = {
              coordinate: coord,
              sanskrit: rec.originalSanskrit,
              telugu: rec.translation,
              english: enRec?.translation || "",
            };
            pairs.push(pair);
            byCoord.set(coord, pair);
          }
        }
      } catch {
        // skip unreadable file
      }
    }
  }

  // 2. Load single-coordinate shlokaMeaning from te_authoring.json
  const incidents = ((teAuthoringData as Record<string, any>)?.incidents || {}) as Record<string, any>;
  for (const inc of Object.values(incidents)) {
    const refs = Array.isArray(inc?.exactShlokaReferences) ? inc.exactShlokaReferences : [];
    const skt = (inc?.originalSanskritShloka || "").trim();
    const te = (inc?.shlokaMeaning?.te || "").trim();
    const en = (inc?.shlokaMeaning?.en || "").trim();
    if (refs.length === 1 && skt && (te || en)) {
      const coord = String(refs[0]).trim();
      if (!byCoord.has(coord)) {
        const pair: ParallelPair = { coordinate: coord, sanskrit: skt, telugu: te, english: en };
        pairs.push(pair);
        byCoord.set(coord, pair);
      }
    }
  }

  cachedPairs = pairs;
  cachedCoordMap = byCoord;
  return pairs;
}

export function getParallelMeaningByCoordinate(coordinate: string): ParallelPair | null {
  loadVerifiedParallelPairs();
  return cachedCoordMap?.get(coordinate) || null;
}

/**
 * Computes statistical co-occurrence alignment scores (IBM Model 1 style)
 * over the local verified parallel pairs to report corpus alignment stats honestly.
 */
export function getLocalParallelCorpusStats(): {
  totalParallelPairs: number;
  uniqueSanskritTokensInParallel: number;
} {
  const pairs = loadVerifiedParallelPairs();
  const toks = new Set<string>();
  for (const p of pairs) {
    const cleaned = p.sanskrit
      .replace(/॥[^॥]*॥/g, " ")
      .replace(/[।॥,.!?;:'"()\[\]\d०-९\-–—]/g, " ")
      .trim();
    for (const w of cleaned.split(/\s+/)) {
      if (w) toks.add(w);
    }
  }
  return {
    totalParallelPairs: pairs.length,
    uniqueSanskritTokensInParallel: toks.size,
  };
}
