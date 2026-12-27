import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";
import {
  findVerifiedTeluguForUploadedShloka,
  normalizeSanskritForCorrespondence,
} from "../lib/corpus/verified-telugu-lookup";

export interface TeShlokaAuthoringRecord {
  coordinate: string;
  kanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  canonicalSanskrit?: string;
  uploadedSanskrit: string;
  englishTranslation: string;
  englishExplanation: string;
  teluguTranslation: string | null;
  teluguExplanation: string | null;
  conversionStatus: "CONVERTED_PILOT" | "VERIFIED_EXISTING" | "PENDING_CONVERSION";
  reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED" | "VERIFIED" | "PENDING";
  authoringStatus: string;
  provenance: {
    canonicalSource?: string;
    uploadedSource: string;
    authoringMethod: string;
    humanVerified: boolean;
  };
  reviewNotes?: string;
}

export interface TeShlokaAuthoringDataset {
  schemaVersion: number;
  language: "te";
  description: string;
  totalRecords: number;
  records: Record<string, TeShlokaAuthoringRecord>;
}

export interface Mission27ProgressStats {
  totalUploadedRecords: number;
  englishTranslationAvailable: number;
  englishExplanationAvailable: number;
  teluguTranslationConverted: number;
  teluguExplanationConverted: number;
  pendingTranslationConversion: number;
  pendingExplanationConversion: number;
  reviewRequired: number;
  verifiedExisting: number;
  perKanda: Array<{
    kandaNumber: number;
    kandaName: string;
    total: number;
    englishTranslationAvailable: number;
    englishExplanationAvailable: number;
    teluguTranslationConverted: number;
    teluguExplanationConverted: number;
  }>;
}

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");

export function loadTeShlokaAuthoringDataset(): TeShlokaAuthoringDataset {
  if (!fs.existsSync(AUTHORING_PATH)) {
    return {
      schemaVersion: 1,
      language: "te",
      description:
        "Separate local Telugu authoring dataset for Valmiki Ramayana Shloka translations and explanations.",
      totalRecords: 0,
      records: {},
    };
  }
  return JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as TeShlokaAuthoringDataset;
}

export function computeMission27Progress(): Mission27ProgressStats {
  const kandas = getUploadedKandaIndexes();
  const authoring = loadTeShlokaAuthoringDataset();

  let totalUploadedRecords = 0;
  let englishTranslationAvailable = 0;
  let englishExplanationAvailable = 0;
  let teluguTranslationConverted = 0;
  let teluguExplanationConverted = 0;
  let reviewRequired = 0;
  let verifiedExisting = 0;

  const perKanda: Mission27ProgressStats["perKanda"] = [];

  for (const k of kandas) {
    let kTransEn = 0;
    let kExplEn = 0;
    let kTransTe = 0;
    let kExplTe = 0;

    for (const s of k.sargas) {
      const items = getUploadedSargaShlokas(k.kandaNumber, s.sargaNumber) || [];
      for (const item of items) {
        totalUploadedRecords++;
        if (item.translation?.trim()) {
          englishTranslationAvailable++;
          kTransEn++;
        }
        if (item.explanation?.trim()) {
          englishExplanationAvailable++;
          kExplEn++;
        }

        const authRec = authoring.records[item.recordId];
        const matched = findVerifiedTeluguForUploadedShloka(
          item.kandaNumber,
          item.sargaNumber,
          item.shlokaNumber,
          item.shlokaText
        );

        const hasTeTrans = Boolean(matched?.teluguTranslation?.trim() || authRec?.teluguTranslation?.trim());
        const hasTeExpl = Boolean(matched?.teluguExplanation?.trim() || authRec?.teluguExplanation?.trim());

        if (hasTeTrans) {
          teluguTranslationConverted++;
          kTransTe++;
        }
        if (hasTeExpl) {
          teluguExplanationConverted++;
          kExplTe++;
        }

        if (authRec?.reviewStatus === "MACHINE_ASSISTED_REVIEW_REQUIRED" || authRec?.authoringStatus === "MACHINE_ASSISTED_REVIEW_REQUIRED") {
          reviewRequired++;
        } else if (matched?.authoringStatus === "VERIFIED") {
          verifiedExisting++;
        }
      }
    }

    perKanda.push({
      kandaNumber: k.kandaNumber,
      kandaName: k.name,
      total: k.shlokaCount,
      englishTranslationAvailable: kTransEn,
      englishExplanationAvailable: kExplEn,
      teluguTranslationConverted: kTransTe,
      teluguExplanationConverted: kExplTe,
    });
  }

  return {
    totalUploadedRecords,
    englishTranslationAvailable,
    englishExplanationAvailable,
    teluguTranslationConverted,
    teluguExplanationConverted,
    pendingTranslationConversion: totalUploadedRecords - teluguTranslationConverted,
    pendingExplanationConversion: totalUploadedRecords - teluguExplanationConverted,
    reviewRequired,
    verifiedExisting,
    perKanda,
  };
}

export function exportPendingBatch(
  kandaNumber: number,
  batchSize = 25,
  offset = 0
): Array<{
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  uploadedSanskrit: string;
  englishTranslation: string;
  englishExplanation: string;
}> {
  const clampedSize = Math.min(50, Math.max(1, batchSize));
  const kandas = getUploadedKandaIndexes();
  const k = kandas.find((x) => x.kandaNumber === kandaNumber);
  if (!k) return [];

  const authoring = loadTeShlokaAuthoringDataset();
  const pending: Array<{
    coordinate: string;
    kanda: number;
    sarga: number;
    shloka: number;
    uploadedSanskrit: string;
    englishTranslation: string;
    englishExplanation: string;
  }> = [];

  for (const s of k.sargas) {
    const items = getUploadedSargaShlokas(k.kandaNumber, s.sargaNumber) || [];
    for (const item of items) {
      const existing = authoring.records[item.recordId];
      if (existing?.teluguTranslation && existing?.teluguExplanation) continue;
      pending.push({
        coordinate: item.recordId,
        kanda: item.kandaNumber,
        sarga: item.sargaNumber,
        shloka: item.shlokaNumber,
        uploadedSanskrit: item.shlokaText,
        englishTranslation: item.translation || "",
        englishExplanation: item.explanation || "",
      });
    }
  }

  return pending.slice(offset, offset + clampedSize);
}

export function importValidatedBatch(
  entries: Array<{
    coordinate: string;
    kanda: number;
    sarga: number;
    shloka: number;
    uploadedSanskrit: string;
    teluguTranslation: string;
    teluguExplanation: string;
    authoringMethod?: string;
  }>
): { imported: number; skipped: number; errors: string[] } {
  const authoring = loadTeShlokaAuthoringDataset();
  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const entry of entries) {
    const items = getUploadedSargaShlokas(entry.kanda, entry.sarga) || [];
    const source = items.find((i) => i.shlokaNumber === entry.shloka);
    if (!source) {
      errors.push(`Coordinate ${entry.coordinate} not found in uploaded dataset.`);
      skipped++;
      continue;
    }
    if (
      normalizeSanskritForCorrespondence(source.shlokaText) !==
      normalizeSanskritForCorrespondence(entry.uploadedSanskrit)
    ) {
      errors.push(`Sanskrit mismatch for ${entry.coordinate}.`);
      skipped++;
      continue;
    }
    const teTrans = (entry.teluguTranslation || "").trim();
    const teExpl = (entry.teluguExplanation || "").trim();
    if (!teTrans || !teExpl) {
      errors.push(`Empty Telugu translation or explanation for ${entry.coordinate}.`);
      skipped++;
      continue;
    }
    if (teTrans === (source.translation || "").trim() || teExpl === (source.explanation || "").trim()) {
      errors.push(`English fallback detected for ${entry.coordinate}.`);
      skipped++;
      continue;
    }

    authoring.records[entry.coordinate] = {
      coordinate: entry.coordinate,
      kanda: entry.kanda,
      kandaName: source.kandaName,
      sarga: entry.sarga,
      shloka: entry.shloka,
      uploadedSanskrit: source.shlokaText,
      englishTranslation: source.translation || "",
      englishExplanation: source.explanation || "",
      teluguTranslation: teTrans,
      teluguExplanation: teExpl,
      conversionStatus: "CONVERTED_PILOT",
      reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      provenance: {
        uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${String(entry.kanda).padStart(2, "0")}_*/sarga_${String(entry.sarga).padStart(3, "0")}.json#${entry.coordinate}`,
        authoringMethod: entry.authoringMethod || "mission27_batch_authoring",
        humanVerified: false,
      },
    };
    imported++;
  }

  authoring.totalRecords = Object.keys(authoring.records).length;
  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");
  return { imported, skipped, errors };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === "--status" || args.length === 0) {
    console.log(JSON.stringify(computeMission27Progress(), null, 2));
  } else if (args[0] === "--export-batch") {
    const kanda = Number(args[1] || "1");
    const size = Number(args[2] || "25");
    const offset = Number(args[3] || "0");
    console.log(JSON.stringify(exportPendingBatch(kanda, size, offset), null, 2));
  }
}
