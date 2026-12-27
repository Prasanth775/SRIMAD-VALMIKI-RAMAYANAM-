import fs from "node:fs";
import path from "node:path";
import {
  analyzeEnglishLayer1,
  buildGroundedPartialExplanation,
  buildUnifiedKnowledgeRegistry,
  detectNeighbourLeakage,
  runEngine6TeluguComposition,
} from "../lib/corpus/mission57-partial-engine";
import { normalizeSanskritSandhiAware } from "./mission32-meaning-intelligence";

const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");
const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");

export function runMission57PartialRecovery() {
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

  const oldMatched = authoring.totalRecords;
  const oldPending = queueDoc.queue.length;
  const oldByMatchType = { ...authoring.summary.byMatchType };

  // Seed lastLocationBySarga from matched records
  const lastLocationBySarga = new Map<string, string>();
  for (const r of Object.values(authoring.records)) {
    const l1 = analyzeEnglishLayer1(r.englishExplanation || "");
    if (l1.locations.length > 0) lastLocationBySarga.set(`${r.kanda}.${r.sarga}`, l1.locations[0]);
  }

  // Phase 6: Investigate the 248 potential context leakage warnings from Mission 56
  let leakageChecked = 0;
  let leakageConfirmed = 0;
  const leakageFindings: Array<{ coordinate: string; matchType: string; sourceCoordinate: string; reason: string; humanVerified: boolean }> = [];
  for (const r of Object.values(authoring.records)) {
    const srcCoord = r.sourceCoordinate ? String(r.sourceCoordinate) : "";
    const srcRec = srcCoord ? authoring.records[srcCoord] : null;
    if (!srcRec?.englishExplanation) continue;
    leakageChecked++;
    const leak = detectNeighbourLeakage(r.englishExplanation || "", srcRec.englishExplanation, r.matchType);
    if (leak.hasLeakage) {
      leakageConfirmed++;
      if (leakageFindings.length < 100) {
        leakageFindings.push({
          coordinate: r.coordinate,
          matchType: r.matchType,
          sourceCoordinate: srcCoord,
          reason: leak.reason || "Unspecified leakage",
          humanVerified: Boolean(r.provenance?.humanVerified),
        });
      }
    }
  }

  // Phase 1-5: Process all 960 pending records
  const recovered: Array<any> = [];
  const unresolved: Array<any> = [];
  const kandaRecovery: Record<number, { kanda: number; kandaName: string; recovered: number; stillPending: number; pendingBefore: number }> = {};

  let internalLabelViolations = 0;
  let englishFallbackViolations = 0;
  let teluguScriptFailures = 0;

  for (const item of queueDoc.queue) {
    if (!kandaRecovery[item.kanda]) {
      kandaRecovery[item.kanda] = { kanda: item.kanda, kandaName: item.kandaName, recovered: 0, stillPending: 0, pendingBefore: 0 };
    }
    kandaRecovery[item.kanda].pendingBefore++;

    const ks = `${item.kanda}.${item.sarga}`;
    const res = buildGroundedPartialExplanation(item, registry, lastLocationBySarga.get(ks));

    if (res.matchCategory === "PARTIAL" && res.teluguMeaning) {
      const e6 = runEngine6TeluguComposition(res.teluguMeaning, item.englishExplanation, "PARTIAL", false);
      const finalTe = e6.polishedTelugu || res.teluguMeaning;
      if (/\b(PARTIAL|THEMATIC|SEMANTIC|STRONG_PARTIAL|EXACT|PENDING)\b/.test(finalTe)) internalLabelViolations++;
      if (finalTe.trim() === item.englishExplanation.trim()) englishFallbackViolations++;
      if (!/[\u0C00-\u0C7F]/.test(finalTe)) teluguScriptFailures++;

      kandaRecovery[item.kanda].recovered++;
      recovered.push({
        coordinate: item.coordinate,
        kanda: item.kanda,
        kandaName: item.kandaName,
        sarga: item.sarga,
        shloka: item.shloka,
        englishExplanation: item.englishExplanation,
        teluguMeaning: finalTe,
        classification: "PARTIAL",
        evidenceChars: res.evidenceChars,
        evidenceActions: res.evidenceActions,
        evidenceLocations: res.evidenceLocations,
        evidenceWeapons: res.evidenceWeapons,
        evidenceDhatus: res.evidenceDhatus,
        confidence: res.confidence,
        recoveryMethod: "mission57_partial_evidence_engine",
        humanVerified: false,
        authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
        reason: res.reason,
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
        reason: res.reason,
      });
    }
  }

  // Integrate recovered PARTIAL records safely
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
      sourceSanskritCorrespondence: r.evidenceDhatus.length > 0 || r.evidenceChars.length > 0,
      explanationEvidence: r.reason,
      contextUsed: "mission57_partial_evidence_engine",
      conversionStatus: "MISSION57_PARTIAL",
      reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      partialCoverageNote: "Partial Telugu coverage grounded in shloka-specific evidence; full verse details require review.",
      provenance: {
        uploadedSource: `te_shloka_authoring_queue#${r.coordinate}`,
        authoringMethod: "mission57_partial_evidence_engine",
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

  // Final Dataset Counts & Validation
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
  const seenCoords = new Set<string>();
  let duplicateCoordinates = 0;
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

  authoring.schemaVersion = 23;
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
        schemaVersion: 19,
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

  // Write the 4 JSON deliverables
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission57-partial-recovery-report.json"),
    JSON.stringify(
      {
        originalPending: oldPending,
        completeRecovered: 0,
        strongPartialRecovered: 0,
        partialRecovered: recovered.length,
        thematicRecovered: 0,
        stillPending: remainingQueue.length,
        kandaRecovery: Object.values(kandaRecovery).sort((a, b) => a.kanda - b.kanda),
        samples: recovered.slice(0, 40),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission57-unresolved-records.json"),
    JSON.stringify(
      {
        totalUnresolved: unresolved.length,
        records: unresolved,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission57-evidence-audit.json"),
    JSON.stringify(
      {
        leakageChecked,
        leakageConfirmed,
        findings: leakageFindings,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission57-quality-validation.json"),
    JSON.stringify(
      {
        totalMatched: authoring.totalRecords,
        duplicateCoordinates,
        allTeluguScriptValid,
        allNoEnglishFallback,
        internalLabelViolations,
        englishFallbackViolations,
        teluguScriptFailures,
        humanVerifiedCount,
        machineAssistedCount,
        byMatchType,
        newCoveragePercent: Number(((authoring.totalRecords / 23291) * 100).toFixed(2)),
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
        originalPending: oldPending,
        partialRecovered: recovered.length,
        stillPending: remainingQueue.length,
        newMatched: authoring.totalRecords,
        newCoveragePercent: Number(((authoring.totalRecords / 23291) * 100).toFixed(2)),
        byMatchType,
        humanVerifiedCount,
        machineAssistedCount,
        qualityChecks: {
          duplicateCoordinates,
          internalLabelViolations,
          englishFallbackViolations,
          teluguScriptFailures,
          leakageConfirmed,
        },
        elapsedMs,
        memMb,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission57PartialRecovery();
}
