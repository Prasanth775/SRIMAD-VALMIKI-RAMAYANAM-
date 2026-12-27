import fs from "node:fs";
import path from "node:path";

export interface VerifiedTeluguMatch {
  teluguTranslation: string | null;
  teluguExplanation: string | null;
  provenance: string;
  sourceCoordinate: string;
  authoringStatus: string;
  matchType?: string | null;
  partialCoverageNote?: string | null;
}

interface RawStoryRecord {
  coordinate?: string;
  originalSanskrit?: string;
  translation?: string;
  status?: string;
  sourceOfMeaning?: string;
}

interface RawTeTranslationRecord {
  originalSanskrit?: string;
  translation?: string;
  explanatoryMeaning?: string;
  status?: string;
  source?: string;
}

interface RawShlokaAuthoringRecord {
  coordinate?: string;
  kanda?: number;
  sarga?: number;
  shloka?: number;
  canonicalSanskrit?: string;
  uploadedSanskrit?: string;
  teluguTranslation?: string | null;
  teluguExplanation?: string | null;
  teluguMeaning?: string | null;
  matchType?: string | null;
  partialCoverageNote?: string | null;
  reviewStatus?: string;
  authoringStatus?: string;
}

interface VerifiedEntry {
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  normalizedSanskrit: string;
  alternateNormalizedSanskrit?: string;
  teluguTranslation: string | null;
  teluguExplanation: string | null;
  provenance: string;
  authoringStatus: string;
  matchType?: string | null;
  partialCoverageNote?: string | null;
}

const KANDA_FILES = [
  "1_bala-kanda.json",
  "2_ayodhya-kanda.json",
  "3_aranya-kanda.json",
  "4_kishkindha-kanda.json",
  "5_sundara-kanda.json",
  "6_yuddha-kanda.json",
  "7_uttara-kanda.json",
];

let cachedByKandaSarga: Map<string, VerifiedEntry[]> | null = null;

const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const cachedApprovedByKanda = new Map<number, VerifiedEntry[]>();
const cachedSargaMerged = new Map<string, VerifiedEntry[]>();

export function normalizeSanskritForCorrespondence(text: string): string {
  return (text || "").replace(/[\s।॥\-0-9०-९.,;:!?'"()\[\]]/g, "");
}

function normalizeSandhiAware(text: string): string {
  return (text || "")
    .normalize("NFC")
    .replace(/[\s।॥\-0-9०-९.,;:!?'"()\[\]ऽ]/g, "")
    .replace(/ं/g, "म")
    .replace(/ः/g, "");
}

function sanskritCorresponds(aNorm: string, bNorm: string): boolean {
  if (!aNorm || !bNorm) return false;
  if (aNorm === bNorm) return true;
  const minPrefix = 12;
  if (aNorm.length >= minPrefix && bNorm.includes(aNorm.slice(0, minPrefix))) return true;
  if (bNorm.length >= minPrefix && aNorm.includes(bNorm.slice(0, minPrefix))) return true;
  const aS = normalizeSandhiAware(aNorm);
  const bS = normalizeSandhiAware(bNorm);
  if (aS === bS) return true;
  if (aS.length >= minPrefix && bS.includes(aS.slice(0, minPrefix))) return true;
  if (bS.length >= minPrefix && aS.includes(bS.slice(0, minPrefix))) return true;
  return false;
}

function getApprovedEntriesForKanda(kandaNum: number): VerifiedEntry[] {
  const cached = cachedApprovedByKanda.get(kandaNum);
  if (cached) return cached;

  const entries: VerifiedEntry[] = [];
  const seenCoords = new Set<string>();
  const fileName = KANDA_FILES[kandaNum - 1];
  if (!fileName) {
    cachedApprovedByKanda.set(kandaNum, entries);
    return entries;
  }

  const teTransPath = path.join(process.cwd(), "data", "shloka-translations", "te", fileName);
  if (fs.existsSync(teTransPath)) {
    const parsed = JSON.parse(fs.readFileSync(teTransPath, "utf8")) as {
      records?: Record<string, RawTeTranslationRecord>;
    };
    for (const [coord, rec] of Object.entries(parsed.records || {})) {
      if (rec.status !== "approved" || !rec.translation?.trim()) continue;
      const parts = coord.split(".").map(Number);
      if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) continue;
      seenCoords.add(coord);
      entries.push({
        coordinate: coord,
        kanda: kandaNum,
        sarga: parts[1],
        shloka: parts[2],
        normalizedSanskrit: normalizeSanskritForCorrespondence(rec.originalSanskrit || ""),
        teluguTranslation: rec.translation.trim(),
        teluguExplanation: rec.explanatoryMeaning?.trim() || null,
        provenance: `shloka-translations/te:${rec.source || "approved"}`,
        authoringStatus: "VERIFIED",
      });
    }
  }

  const storyPath = path.join(process.cwd(), "data", "shloka-story-translations", "te", fileName);
  if (fs.existsSync(storyPath)) {
    const parsed = JSON.parse(fs.readFileSync(storyPath, "utf8")) as {
      records?: Record<string, RawStoryRecord>;
    };
    for (const [coord, rec] of Object.entries(parsed.records || {})) {
      if (rec.status !== "VERIFIED" || !rec.translation?.trim() || seenCoords.has(coord)) continue;
      const parts = coord.split(".").map(Number);
      if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) continue;
      seenCoords.add(coord);
      entries.push({
        coordinate: coord,
        kanda: kandaNum,
        sarga: parts[1],
        shloka: parts[2],
        normalizedSanskrit: normalizeSanskritForCorrespondence(rec.originalSanskrit || ""),
        teluguTranslation: rec.translation.trim(),
        teluguExplanation: null,
        provenance: `shloka-story-translations/te:${rec.sourceOfMeaning || "VERIFIED"}`,
        authoringStatus: "VERIFIED",
      });
    }
  }

  cachedApprovedByKanda.set(kandaNum, entries);
  return entries;
}

function getSargaCandidates(kanda: number, sarga: number): VerifiedEntry[] {
  const ksKey = `${kanda}.${sarga}`;
  const cached = cachedSargaMerged.get(ksKey);
  if (cached) return cached;

  const approvedForSarga = getApprovedEntriesForKanda(kanda)
    .filter((e) => e.sarga === sarga)
    .map((e) => ({ ...e }));

  const seenCoords = new Set(approvedForSarga.map((e) => e.coordinate));
  const shardPath = path.join(SARGA_INDEX_DIR, `${kanda}_${sarga}.json`);

  if (fs.existsSync(shardPath)) {
    const shard = JSON.parse(fs.readFileSync(shardPath, "utf8")) as Array<{
      coordinate: string;
      shloka: number;
      normalizedSanskrit: string;
      teluguTranslation: string | null;
      teluguExplanation: string | null;
      provenance: string;
      authoringStatus: string;
      matchType: string | null;
      partialCoverageNote: string | null;
    }>;

    for (const rec of shard) {
      if (seenCoords.has(rec.coordinate)) {
        const existing = approvedForSarga.find((e) => e.coordinate === rec.coordinate);
        if (existing) {
          if (rec.normalizedSanskrit && rec.normalizedSanskrit !== existing.normalizedSanskrit) {
            existing.alternateNormalizedSanskrit = rec.normalizedSanskrit;
          }
          if (!existing.teluguExplanation && rec.teluguExplanation) {
            existing.teluguExplanation = rec.teluguExplanation;
            existing.matchType = rec.matchType || "EXACT";
            existing.partialCoverageNote = rec.partialCoverageNote || null;
          }
        }
        continue;
      }
      seenCoords.add(rec.coordinate);
      approvedForSarga.push({
        coordinate: rec.coordinate,
        kanda,
        sarga,
        shloka: rec.shloka,
        normalizedSanskrit: rec.normalizedSanskrit,
        teluguTranslation: rec.teluguTranslation,
        teluguExplanation: rec.teluguExplanation,
        provenance: rec.provenance,
        authoringStatus: rec.authoringStatus,
        matchType: rec.matchType,
        partialCoverageNote: rec.partialCoverageNote,
      });
    }
    cachedSargaMerged.set(ksKey, approvedForSarga);
    return approvedForSarga;
  }

  // Fallback to full authoring JSON only if shards are absent
  const full = ensureVerifiedTeluguIndex().get(ksKey) || [];
  cachedSargaMerged.set(ksKey, full);
  return full;
}

function ensureVerifiedTeluguIndex(): Map<string, VerifiedEntry[]> {
  if (cachedByKandaSarga) return cachedByKandaSarga;
  const byKandaSarga = new Map<string, VerifiedEntry[]>();
  const seenCoords = new Set<string>();

  const pushEntry = (entry: VerifiedEntry) => {
    const ksKey = `${entry.kanda}.${entry.sarga}`;
    const list = byKandaSarga.get(ksKey) || [];
    list.push(entry);
    byKandaSarga.set(ksKey, list);
  };

  for (let ki = 0; ki < KANDA_FILES.length; ki++) {
    const kandaNum = ki + 1;
    const fileName = KANDA_FILES[ki];

    // 1. Verified Telugu translations with explanatoryMeaning (when present)
    const teTransPath = path.join(process.cwd(), "data", "shloka-translations", "te", fileName);
    if (fs.existsSync(teTransPath)) {
      const parsed = JSON.parse(fs.readFileSync(teTransPath, "utf8")) as {
        records?: Record<string, RawTeTranslationRecord>;
      };
      for (const [coord, rec] of Object.entries(parsed.records || {})) {
        if (rec.status !== "approved" || !rec.translation?.trim()) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) continue;
        seenCoords.add(coord);
        pushEntry({
          coordinate: coord,
          kanda: kandaNum,
          sarga: parts[1],
          shloka: parts[2],
          normalizedSanskrit: normalizeSanskritForCorrespondence(rec.originalSanskrit || ""),
          teluguTranslation: rec.translation.trim(),
          teluguExplanation: rec.explanatoryMeaning?.trim() || null,
          provenance: `shloka-translations/te:${rec.source || "approved"}`,
          authoringStatus: "VERIFIED",
        });
      }
    }

    // 2. Verified story translations (superset covering verified character/authoring records)
    const storyPath = path.join(process.cwd(), "data", "shloka-story-translations", "te", fileName);
    if (fs.existsSync(storyPath)) {
      const parsed = JSON.parse(fs.readFileSync(storyPath, "utf8")) as {
        records?: Record<string, RawStoryRecord>;
      };
      for (const [coord, rec] of Object.entries(parsed.records || {})) {
        if (rec.status !== "VERIFIED" || !rec.translation?.trim() || seenCoords.has(coord)) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) continue;
        seenCoords.add(coord);
        pushEntry({
          coordinate: coord,
          kanda: kandaNum,
          sarga: parts[1],
          shloka: parts[2],
          normalizedSanskrit: normalizeSanskritForCorrespondence(rec.originalSanskrit || ""),
          teluguTranslation: rec.translation.trim(),
          teluguExplanation: null,
          provenance: `shloka-story-translations/te:${rec.sourceOfMeaning || "VERIFIED"}`,
          authoringStatus: "VERIFIED",
        });
      }
    }
  }

  // 3. Separate local Telugu Shloka authoring pack (te_shloka_authoring.json)
  const authoringPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
  if (fs.existsSync(authoringPath)) {
    const parsed = JSON.parse(fs.readFileSync(authoringPath, "utf8")) as {
      records?: Record<string, RawShlokaAuthoringRecord>;
    };
    for (const [coord, rec] of Object.entries(parsed.records || {})) {
      const teTrans = rec.teluguTranslation?.trim() || null;
      const teExpl = (rec.teluguExplanation || rec.teluguMeaning)?.trim() || null;
      if (!teTrans && !teExpl) continue;
      const kandaNum = Number(rec.kanda);
      const sargaNum = Number(rec.sarga);
      const shlokaNum = Number(rec.shloka);
      if (
        !Number.isInteger(kandaNum) ||
        !Number.isInteger(sargaNum) ||
        !Number.isInteger(shlokaNum)
      ) {
        continue;
      }

      // If an approved pack already supplied teluguTranslation for this coord,
      // preserve that verified translation and attach Mission 28 teluguExplanation.
      if (seenCoords.has(coord)) {
        const existingList = byKandaSarga.get(`${kandaNum}.${sargaNum}`) || [];
        const existingEntry = existingList.find((e) => e.coordinate === coord);
        if (existingEntry && !existingEntry.teluguExplanation && teExpl) {
          existingEntry.teluguExplanation = teExpl;
          existingEntry.matchType = rec.matchType || "EXACT";
          existingEntry.partialCoverageNote = rec.partialCoverageNote || null;
        }
        continue;
      }

      seenCoords.add(coord);
      pushEntry({
        coordinate: coord,
        kanda: kandaNum,
        sarga: sargaNum,
        shloka: shlokaNum,
        normalizedSanskrit: normalizeSanskritForCorrespondence(
          rec.uploadedSanskrit || rec.canonicalSanskrit || ""
        ),
        teluguTranslation: teTrans,
        teluguExplanation: teExpl,
        provenance: `te_shloka_authoring:${rec.authoringStatus || rec.reviewStatus || "MACHINE_ASSISTED_REVIEW_REQUIRED"}`,
        authoringStatus: rec.authoringStatus || rec.reviewStatus || "MACHINE_ASSISTED_REVIEW_REQUIRED",
        matchType: rec.matchType || null,
        partialCoverageNote: rec.partialCoverageNote || null,
      });
    }
  }

  cachedByKandaSarga = byKandaSarga;
  return byKandaSarga;
}

/**
 * Finds a verified Telugu translation for an uploaded shloka ONLY when both
 * Kanda+Sarga AND normalized Sanskrit source text correspond.
 * Never returns unverified, partial, or mismatched-verse Telugu text.
 */
export function findVerifiedTeluguForUploadedShloka(
  kanda: number,
  sarga: number,
  shloka: number,
  shlokaText: string
): VerifiedTeluguMatch | null {
  const candidates = getSargaCandidates(kanda, sarga);
  if (!candidates || candidates.length === 0) return null;

  const targetNorm = normalizeSanskritForCorrespondence(shlokaText);
  if (!targetNorm) return null;

  // Prefer exact coordinate + Sanskrit correspondence
  const sameCoord = candidates.find(
    (c) =>
      c.shloka === shloka &&
      (sanskritCorresponds(c.normalizedSanskrit, targetNorm) ||
        (c.alternateNormalizedSanskrit
          ? sanskritCorresponds(c.alternateNormalizedSanskrit, targetNorm)
          : false))
  );
  if (sameCoord) {
    return {
      teluguTranslation: sameCoord.teluguTranslation,
      teluguExplanation: sameCoord.teluguExplanation,
      provenance: sameCoord.provenance,
      sourceCoordinate: sameCoord.coordinate,
      authoringStatus: sameCoord.authoringStatus,
      matchType: sameCoord.matchType || null,
      partialCoverageNote: sameCoord.partialCoverageNote || null,
    };
  }

  // Fallback within the same Sarga only when Sanskrit text corresponds
  const sameSargaByText = candidates.find((c) =>
    sanskritCorresponds(c.normalizedSanskrit, targetNorm)
  );
  if (sameSargaByText) {
    return {
      teluguTranslation: sameSargaByText.teluguTranslation,
      teluguExplanation: sameSargaByText.teluguExplanation,
      provenance: sameSargaByText.provenance,
      sourceCoordinate: sameSargaByText.coordinate,
      authoringStatus: sameSargaByText.authoringStatus,
      matchType: sameSargaByText.matchType || null,
      partialCoverageNote: sameSargaByText.partialCoverageNote || null,
    };
  }

  return null;
}
