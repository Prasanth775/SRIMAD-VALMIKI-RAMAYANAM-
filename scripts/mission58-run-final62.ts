import fs from "node:fs";
import path from "node:path";
import { buildUnifiedKnowledgeRegistry, recoverFinal62Record } from "../lib/corpus/mission58-final62-engine";
import { normalizeSanskritSandhiAware } from "./mission32-meaning-intelligence";

const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");
const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");

export function runMission58Final62() {
  const startTime = Date.now();
  const registry = buildUnifiedKnowledgeRegistry();

  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    totalQueued: number;
    queue: Array<{
      coordinate: string;
      kanda: number;
      kandaName: string;
      sarga: number;
      shloka: number;
      uploadedSanskrit: string;
      englishExplanation: string;
    }>;
  };

  const originalPending = queueDoc.queue.length;
  const oldMatched = authoring.totalRecords;
  const oldByMatchType = { ...authoring.summary.byMatchType };

  const recovered: Array<any> = [];
  const unresolved: Array<any> = [];
  const kandaRecovery: Record<number, { kanda: number; kandaName: string; recovered: number; stillPending: number; pendingBefore: number }> = {};

  for (const item of queueDoc.queue) {
    if (!kandaRecovery[item.kanda]) {
      kandaRecovery[item.kanda] = { kanda: item.kanda, kandaName: item.kandaName, recovered: 0, stillPending: 0, pendingBefore: 0 };
    }
    kandaRecovery[item.kanda].pendingBefore++;

    const res = recoverFinal62Record(item, registry);
    if (res.classification === "PARTIAL" && res.teluguMeaning) {
      kandaRecovery[item.kanda].recovered++;
      recovered.push({
        coordinate: item.coordinate,
        kanda: item.kanda,
        kandaName: item.kandaName,
        sarga: item.sarga,
        shloka: item.shloka,
        englishExplanation: item.englishExplanation,
        teluguMeaning: res.teluguMeaning,
        classification: "PARTIAL",
        method: res.method,
        evidenceItems: res.evidenceItems,
        confidence: res.confidence,
        humanVerified: false,
        authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      });
    } else {
      kandaRecovery[item.kanda].stillPending++;
      unresolved.push({
        coordinate: item.coordinate,
        kanda: item.kanda,
        kandaName: item.kandaName,
        sarga: item.sarga,
        shloka: item.shloka,
        englishExplanation: item.englishExplanation,
        reason: "Insufficient grounded concepts or lexicon matches.",
      });
    }
  }

  // Integrate recovered records
  const recoveredSet = new Set<string>();
  for (const r of recovered) {
    recoveredSet.add(r.coordinate);
    const qItem = queueDoc.queue.find((q) => q.coordinate === r.coordinate)!;
    authoring.records[r.coordinate] = {
      coordinate: r.coordinate,
      kanda: r.kanda,
      kandaName: r.kandaName,
      sarga: r.sarga,
      shloka: r.shloka,
      uploadedSanskrit: qItem.uploadedSanskrit,
      englishTranslation: "",
      englishExplanation: r.englishExplanation,
      teluguTranslation: null,
      teluguExplanation: r.teluguMeaning,
      teluguMeaning: r.teluguMeaning,
      matchType: "PARTIAL",
      sourceCoordinate: r.coordinate,
      sourceSanskritCorrespondence: r.evidenceItems.some((e: string) => e.startsWith("sk:")),
      explanationEvidence: `${r.method}: ${r.evidenceItems.join(", ")}`,
      contextUsed: r.method,
      conversionStatus: "MISSION58_PARTIAL",
      reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      partialCoverageNote: "Partial Telugu coverage grounded in shloka-specific concepts/colophon; full details require review.",
      provenance: {
        uploadedSource: `te_shloka_authoring_queue#${r.coordinate}`,
        authoringMethod: "mission58_final62_partial",
        sourceDataset: `shloka:${r.coordinate}`,
        humanVerified: false,
      },
    };

    const shardPath = path.join(SARGA_INDEX_DIR, `${r.kanda}_${r.sarga}.json`);
    const shard = fs.existsSync(shardPath) ? JSON.parse(fs.readFileSync(shardPath, "utf8")) : [];
    if (!shard.some((x: any) => x.coordinate === r.coordinate)) {
      shard.push({
        coordinate: r.coordinate,
        shloka: r.shloka,
        normalizedSanskrit: normalizeSanskritSandhiAware(qItem.uploadedSanskrit),
        teluguTranslation: null,
        teluguExplanation: r.teluguMeaning,
        provenance: `shloka:${r.coordinate}`,
        authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
        matchType: "PARTIAL",
        partialCoverageNote: authoring.records[r.coordinate].partialCoverageNote,
      });
      fs.writeFileSync(shardPath, JSON.stringify(shard), "utf8");
    }
  }

  const byMatchType: Record<string, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };
  let humanVerifiedCount = 0;
  let machineAssistedCount = 0;
  let duplicateCoordinates = 0;
  const seenCoords = new Set<string>();
  let allTeluguScriptValid = 0;
  let allNoEnglishFallback = 0;

  for (const r of Object.values(authoring.records)) {
    if (seenCoords.has(r.coordinate)) duplicateCoordinates++;
    seenCoords.add(r.coordinate);
    byMatchType[r.matchType] = (byMatchType[r.matchType] || 0) + 1;
    if (r.provenance?.humanVerified || r.authoringStatus === "VERIFIED") humanVerifiedCount++;
    else machineAssistedCount++;
    if (/[\u0C00-\u0C7F]/.test(r.teluguMeaning || "")) allTeluguScriptValid++;
    if ((r.teluguMeaning || "").trim() !== (r.englishExplanation || "").trim()) allNoEnglishFallback++;
  }

  const remainingQueue = queueDoc.queue.filter((q) => !recoveredSet.has(q.coordinate));
  byMatchType.PENDING = remainingQueue.length;

  authoring.schemaVersion = 24;
  authoring.totalRecords = Object.keys(authoring.records).length;
  authoring.summary.byMatchType = byMatchType;
  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

  const kandaBatchCounts: Record<number, { kandaNumber: number; kandaName: string; queued: number; batchesOf50: number }> = {};
  const kandaRunningIdx: Record<number, number> = {};
  const updatedQueue = remainingQueue.map((q, idx) => {
    const kIdx = kandaRunningIdx[q.kanda] || 0;
    kandaRunningIdx[q.kanda] = kIdx + 1;
    if (!kandaBatchCounts[q.kanda]) {
      kandaBatchCounts[q.kanda] = { kandaNumber: q.kanda, kandaName: q.kandaName, queued: 0, batchesOf50: 0 };
    }
    kandaBatchCounts[q.kanda].queued++;
    kandaBatchCounts[q.kanda].batchesOf50 = Math.ceil(kandaBatchCounts[q.kanda].queued / 50);
    return { ...q, batchNumber: Math.floor(idx / 50) + 1, kandaBatchNumber: Math.floor(kIdx / 50) + 1 };
  });
  const kandaBatches = Object.values(kandaBatchCounts).sort((a, b) => a.kandaNumber - b.kandaNumber);
  fs.writeFileSync(
    QUEUE_PATH,
    JSON.stringify(
      {
        schemaVersion: 20,
        totalQueued: updatedQueue.length,
        batchSize: 50,
        totalGlobalBatches: Math.ceil(updatedQueue.length / 50),
        totalKandaBatches: kandaBatches.reduce((a, b) => a + b.batchesOf50, 0),
        kandaBatches,
        queue: updatedQueue,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const elapsedMs = Date.now() - startTime;
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

  // Write the 3 JSON deliverables
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission58-recovery-details.json"),
    JSON.stringify(
      {
        originalPending,
        exactSemanticRecovered: 0,
        strongPartialRecovered: 0,
        partialRecovered: recovered.length,
        thematicRecovered: 0,
        stillPending: remainingQueue.length,
        kandaRecovery: Object.values(kandaRecovery).sort((a, b) => a.kanda - b.kanda),
        records: recovered,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission58-unresolved-records.json"),
    JSON.stringify({ totalUnresolved: unresolved.length, records: unresolved }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission58-quality-audit.json"),
    JSON.stringify(
      {
        oldMatched,
        oldByMatchType,
        newMatched: authoring.totalRecords,
        newCoveragePercent: Number(((authoring.totalRecords / 23291) * 100).toFixed(2)),
        byMatchType,
        humanVerifiedCount,
        machineAssistedCount,
        duplicateCoordinates,
        allTeluguScriptValid,
        allNoEnglishFallback,
        processingTimeMs: elapsedMs,
        memoryRssMb: memMb,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        originalPending,
        partialRecovered: recovered.length,
        stillPending: remainingQueue.length,
        newMatched: authoring.totalRecords,
        newCoveragePercent: Number(((authoring.totalRecords / 23291) * 100).toFixed(2)),
        byMatchType,
        humanVerifiedCount,
        machineAssistedCount,
        duplicateCoordinates,
        allTeluguScriptValid,
        allNoEnglishFallback,
        elapsedMs,
        memMb,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission58Final62();
}
