import fs from "node:fs";
import path from "node:path";
import { normalizeEnglishKey } from "../lib/corpus/mission40-en-to-te-engine";

const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const INVENTORY_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission42-full-resource-inventory.json"
);

const hasTe = (s: unknown): s is string => typeof s === "string" && /[\u0C00-\u0C7F]/.test(s) && s.trim().length >= 25;
const hasEn = (s: unknown): s is string => typeof s === "string" && /[a-zA-Z]{3,}/.test(s) && s.trim().length >= 15;

export function buildMission42Inventory() {
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    queue: Array<{ coordinate: string; englishExplanation: string }>;
  };
  const pendingByEnNorm = new Map<string, string[]>();
  const pendingCoords = new Set<string>();
  for (const q of queueDoc.queue) {
    pendingCoords.add(q.coordinate);
    const k = normalizeEnglishKey(q.englishExplanation);
    const list = pendingByEnNorm.get(k) || [];
    list.push(q.coordinate);
    pendingByEnNorm.set(k, list);
  }

  const sourcesScanned: Array<{ file: string; alignedPairs: number; pendingEnHits: number; pendingCoordHits: number }> = [];

  const checkFile = (relPath: string) => {
    const full = path.join(process.cwd(), relPath);
    if (!fs.existsSync(full)) return;
    let alignedPairs = 0;
    let pendingEnHits = 0;
    let pendingCoordHits = 0;

    try {
      const raw = JSON.parse(fs.readFileSync(full, "utf8"));
      const entries: Array<[string, any]> = Array.isArray(raw)
        ? raw.map((x, i) => [String(x?.coordinate || i), x])
        : raw?.records && typeof raw.records === "object"
          ? Object.entries(raw.records)
          : raw?.entries && typeof raw.entries === "object"
            ? Object.entries(raw.entries)
            : raw?.incidents && typeof raw.incidents === "object"
              ? Object.entries(raw.incidents)
              : typeof raw === "object" && raw
                ? Object.entries(raw)
                : [];

      for (const [k, v] of entries) {
        if (!v || typeof v !== "object") continue;
        const en = v.englishExplanation || v.englishMeaning || v.english_translation || v.en || v.enLifeLesson || v.goldEn;
        const te = v.teluguMeaning || v.teluguExplanation || v.telugu_translation || v.te || v.teLifeLesson || v.goldTe || v.teluguSemanticMeaning || v.translationText;
        if (hasEn(en) && hasTe(te)) {
          alignedPairs++;
          if (pendingByEnNorm.has(normalizeEnglishKey(en))) pendingEnHits++;
          const coord = String(v.coordinate || k);
          if (pendingCoords.has(coord)) pendingCoordHits++;
        }
      }
    } catch {
      // skip non-standard
    }
    sourcesScanned.push({ file: relPath, alignedPairs, pendingEnHits, pendingCoordHits });
  };

  // Scan key candidate files across data/
  checkFile("data/shloka-translations/ondemand-cache.json");
  checkFile("data/translations/te_authoring.json");
  checkFile("data/translations/daily_365_life_lessons_te.json");
  checkFile("data/expert-reviews/gold_benchmark_7kandas.json");
  checkFile("data/translations/te_shloka_authoring.json");

  for (const dir of [
    "data/shloka-translations/bilingual",
    "data/shloka-translations/generated/te",
    "data/shloka-semantic-meanings",
    "data/valmiki-bilingual-semantic-final",
    "data/valmiki-bilingual-semantic",
  ]) {
    const absDir = path.join(process.cwd(), dir);
    if (!fs.existsSync(absDir)) continue;
    for (const f of fs.readdirSync(absDir).filter((x) => x.endsWith(".json") && x !== "manifest.json")) {
      checkFile(path.join(dir, f).replace(/\\/g, "/"));
    }
  }

  const totalAligned = sourcesScanned.reduce((a, s) => a + s.alignedPairs, 0);
  const totalPendingEnHits = sourcesScanned.reduce((a, s) => a + s.pendingEnHits, 0);

  fs.writeFileSync(
    INVENTORY_PATH,
    JSON.stringify({ totalFilesScanned: sourcesScanned.length, totalAligned, totalPendingEnHits, sourcesScanned }, null, 2) + "\n",
    "utf8"
  );

  return { totalFilesScanned: sourcesScanned.length, totalAligned, totalPendingEnHits };
}

if (require.main === module) {
  console.log(JSON.stringify(buildMission42Inventory(), null, 2));
}
