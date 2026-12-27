import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { extractTrustedHumanGoldDataset, loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import {
  reconstructSargaCompositionalMeanings,
  type CompositionalMeaningStatus,
} from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

const ROOT = process.cwd();
const OUT_DATASET = path.join(ROOT, "data", "sanskrit-unified-final", "compositional_22681_records.json");
const OUT_ACCEPTANCE = path.join(ROOT, "reports", "critical-compositional-meaning-audit", "master-mission-21-outputs.json");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const t0 = Date.now();
  fs.mkdirSync(path.dirname(OUT_DATASET), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_ACCEPTANCE), { recursive: true });

  const initialHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    initialHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const model = loadStage8Model();
  const goldStatus = extractTrustedHumanGoldDataset();

  // Group all 22,681 shlokas by (kaanda, sarga) in canonical order
  const sargaMap = new Map<string, Array<{ kaanda: number; sarga: number; shloka: number; coordinate: string; sourceSanskrit: string; kandaName: string }>>();
  for (let k = 1; k <= 7; k++) {
    for (const s of shlokasByKanda.get(k) || []) {
      const key = `${s.kaanda}.${String(s.sarga).padStart(4, "0")}`;
      const list = sargaMap.get(key) || [];
      list.push(s);
      sargaMap.set(key, list);
    }
  }

  const enStatusCounts: Record<CompositionalMeaningStatus, number> = {
    COMPLETE_VERIFIED: 0,
    COMPLETE_SUPPORTED: 0,
    PARTIAL_SUPPORTED: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };
  const teStatusCounts: Record<CompositionalMeaningStatus, number> = {
    COMPLETE_VERIFIED: 0,
    COMPLETE_SUPPORTED: 0,
    PARTIAL_SUPPORTED: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };

  let sargaContextUsedCount = 0;
  const compactRecords: Array<Record<string, unknown>> = [];
  const sampleCoords = new Set([
    "1.1.1", "1.1.2", "1.1.8",
    "2.2.2", "2.9.2", "2.19.1",
    "3.18.10", "3.31.21", "3.56.23",
    "4.2.23", "4.66.5", "4.66.7",
    "5.1.1", "5.1.22", "5.15.54",
    "6.1.1", "6.1.5", "6.18.27",
    "7.1.5", "7.2.19", "7.45.12",
  ]);
  const acceptance21: Array<Record<string, unknown>> = [];

  const sortedSargaKeys = Array.from(sargaMap.keys()).sort();
  for (const sKey of sortedSargaKeys) {
    const shlokas = sargaMap.get(sKey)!;
    const split = getSargaGroupedSplit(shlokas[0].kaanda, shlokas[0].sarga);
    const results = reconstructSargaCompositionalMeanings({
      shlokas,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });

    for (const r of results) {
      enStatusCounts[r.englishStatus]++;
      teStatusCounts[r.teluguStatus]++;
      if (r.sargaContextUsed.length > 0) sargaContextUsedCount++;

      compactRecords.push({
        coordinate: r.coordinate,
        englishMeaning: r.englishMeaning,
        englishStatus: r.englishStatus,
        teluguMeaning: r.teluguMeaning,
        teluguStatus: r.teluguStatus,
        internalStatus: r.internalStatus,
        sargaContextUsed: r.sargaContextUsed,
        unresolvedWords: r.unresolvedWords,
        humanVerified: r.humanVerified,
      });

      if (sampleCoords.has(r.coordinate)) {
        acceptance21.push({
          coordinate: r.coordinate,
          sourceSanskrit: r.sourceSanskrit,
          teluguMeaning: r.teluguMeaning,
          teluguStatus: r.teluguStatus,
          englishMeaning: r.englishMeaning,
          englishStatus: r.englishStatus,
          sargaContextUsed: r.sargaContextUsed,
          sourceEvidence: {
            groundedContentRatio: r.proposition.groundedContentRatio,
            ruleAttestedTokens: r.unifiedRepresentation.evidence.ruleAttestedCount,
            unresolvedWords: r.unresolvedWords,
            anvaya: r.anvaya,
          },
          independentlyVerified: r.humanVerified,
        });
      }
    }
  }

  fs.writeFileSync(
    OUT_DATASET,
    JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        totalSargasProcessed: sortedSargaKeys.length,
        totalShlokasProcessed: compactRecords.length,
        enStatusCounts,
        teStatusCounts,
        sargaContextUsedCount,
        records: compactRecords,
      },
      null,
      2
    ),
    "utf-8"
  );

  const finalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    finalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);

  fs.writeFileSync(
    OUT_ACCEPTANCE,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - t0,
        totalSargasProcessed: sortedSargaKeys.length,
        totalShlokasProcessed: compactRecords.length,
        enStatusCounts,
        teStatusCounts,
        sargaContextUsedCount,
        samplesCount: acceptance21.length,
        samples: acceptance21,
        originalKandaSha256Verified: hashesUnchanged,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log(
    `Master Scaling Complete: Sargas=${sortedSargaKeys.length}, Shlokas=${compactRecords.length}, Elapsed=${Date.now() - t0}ms | EN_CompleteSupported=${enStatusCounts.COMPLETE_SUPPORTED}, TE_CompleteSupported=${teStatusCounts.COMPLETE_SUPPORTED}, ContextUsed=${sargaContextUsedCount} | HashesOK=${hashesUnchanged}`
  );
}

main();
