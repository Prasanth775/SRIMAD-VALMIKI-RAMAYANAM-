import fs from "node:fs";
import path from "node:path";
import { normalizeSanskritSandhiAware } from "./mission32-meaning-intelligence";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");

export interface QueueItem {
  coordinate: string;
  kanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  uploadedSanskrit: string;
  englishExplanation: string;
  shlokaProfile?: {
    characters: string[];
    dialogueCue: string;
    narrativePosition: string;
  };
  queueStatus: string;
  batchNumber: number;
  kandaBatchNumber?: number;
}

export interface BatchValidationResult {
  batchSize: number;
  validCount: number;
  rejectedCount: number;
  errors: string[];
}

export function validateAuthoringBatch50(
  candidates: Array<{
    coordinate: string;
    uploadedSanskrit: string;
    englishExplanation: string;
    teluguMeaning: string;
    reviewStatus?: string;
    humanVerified?: boolean;
  }>,
  existingRecords: Record<string, any>
): BatchValidationResult {
  const errors: string[] = [];
  let validCount = 0;
  const seenMeanings = new Set<string>();

  for (const c of candidates) {
    const te = (c.teluguMeaning || "").trim();
    const en = (c.englishExplanation || "").trim();
    if (!en) {
      errors.push(`${c.coordinate}: missing English explanation source.`);
      continue;
    }
    if (!c.uploadedSanskrit || normalizeSanskritSandhiAware(c.uploadedSanskrit).length < 5) {
      errors.push(`${c.coordinate}: invalid Sanskrit source.`);
      continue;
    }
    if (te.length < 20 || !/[\u0C00-\u0C7F]/.test(te)) {
      errors.push(`${c.coordinate}: Telugu meaning missing or insufficient Telugu script.`);
      continue;
    }
    if (te === en) {
      errors.push(`${c.coordinate}: English fallback detected.`);
      continue;
    }
    if (seenMeanings.has(te)) {
      errors.push(`${c.coordinate}: duplicate Telugu meaning within batch.`);
      continue;
    }
    if (c.humanVerified === true && c.reviewStatus !== "VERIFIED") {
      errors.push(`${c.coordinate}: machine-assisted entry cannot be marked humanVerified.`);
      continue;
    }
    if (existingRecords[c.coordinate]?.reviewStatus === "VERIFIED") {
      errors.push(`${c.coordinate}: would overwrite existing VERIFIED record.`);
      continue;
    }
    seenMeanings.add(te);
    validCount++;
  }

  return {
    batchSize: candidates.length,
    validCount,
    rejectedCount: candidates.length - validCount,
    errors,
  };
}

export function runMission33Readiness() {
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    totalRecords: number;
    records: Record<string, any>;
  };
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    schemaVersion: number;
    totalQueued: number;
    batchSize: number;
    queue: QueueItem[];
  };

  const byKandaCounts: Record<number, { kandaName: string; queued: number; batchesOf50: number }> = {};
  const kandaRunningIdx: Record<number, number> = {};
  let withEnglishCount = 0;

  const groupedQueue = queueDoc.queue.map((item, idx) => {
    const k = item.kanda;
    const kIdx = kandaRunningIdx[k] || 0;
    kandaRunningIdx[k] = kIdx + 1;
    const kandaBatchNumber = Math.floor(kIdx / 50) + 1;
    const globalBatchNumber = Math.floor(idx / 50) + 1;

    if (item.englishExplanation?.trim()) withEnglishCount++;

    if (!byKandaCounts[k]) {
      byKandaCounts[k] = { kandaName: item.kandaName, queued: 0, batchesOf50: 0 };
    }
    byKandaCounts[k].queued++;
    byKandaCounts[k].batchesOf50 = Math.ceil(byKandaCounts[k].queued / 50);

    return {
      ...item,
      batchNumber: globalBatchNumber,
      kandaBatchNumber,
    };
  });

  const kandaSummary = Object.entries(byKandaCounts)
    .map(([k, v]) => ({ kandaNumber: Number(k), ...v }))
    .sort((a, b) => a.kandaNumber - b.kandaNumber);

  const totalKandaBatches = kandaSummary.reduce((acc, k) => acc + k.batchesOf50, 0);

  fs.writeFileSync(
    QUEUE_PATH,
    JSON.stringify(
      {
        schemaVersion: 3,
        totalQueued: groupedQueue.length,
        batchSize: 50,
        totalGlobalBatches: Math.ceil(groupedQueue.length / 50),
        totalKandaBatches,
        kandaBatches: kandaSummary,
        queue: groupedQueue,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Dry-run validation on a 50-record batch structure (testing validator gates without fabricating meanings)
  const batch1 = groupedQueue.filter((q) => q.kanda === 1 && q.kandaBatchNumber === 1);
  const dryRunEmptyCheck = validateAuthoringBatch50(
    batch1.map((b) => ({
      coordinate: b.coordinate,
      uploadedSanskrit: b.uploadedSanskrit,
      englishExplanation: b.englishExplanation,
      teluguMeaning: "",
    })),
    authoring.records
  );

  return {
    preservedExistingRecords: authoring.totalRecords,
    totalQueued: groupedQueue.length,
    withEnglishExplanationCount: withEnglishCount,
    totalKandaBatches,
    kandaSummary,
    localEnToTeEngineAvailable: false,
    newlyGeneratedTeluguMeanings: 0,
    dryRunBatch1Size: batch1.length,
    dryRunRejectsEmptyTeluguCount: dryRunEmptyCheck.rejectedCount,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission33Readiness(), null, 2));
}
