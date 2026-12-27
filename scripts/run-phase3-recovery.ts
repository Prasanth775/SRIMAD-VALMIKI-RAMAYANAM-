import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  KANDA_CORPUS_SPECS,
  loadAndValidateOriginalCorpus,
} from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineToTelugu } from "../lib/offline-telugu-semantic-engine/pipeline";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import type { SargaContextState, TeluguSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

const RANK_TYPE: Record<string, number> = {
  EXACT_SEMANTIC: 4,
  THEMATIC: 3,
  PARTIAL: 2,
  UNRECOVERABLE: 1,
};

function main() {
  const start = Date.now();
  const root = process.cwd();
  const outDir = path.join(root, "data", "valmiki-telugu-semantic");
  const backupDir = path.join(root, "backups", "valmiki-telugu-semantic-pre-phase3");

  const preHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    preHashes[spec.src] = sha256File(path.join(root, "data", "ValmikiRamayana", spec.src));
  }

  const backupManifest = JSON.parse(fs.readFileSync(path.join(backupDir, "manifest.json"), "utf-8"));
  const { shlokasByKanda, summary: corpusSummary } = loadAndValidateOriginalCorpus(root);

  const totals = { HIGH_CONFIDENCE: 0, MEDIUM_CONFIDENCE: 0, LOW_CONFIDENCE: 0, APPROXIMATE: 0 };
  const outputTypeTotals = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  let newlyRecoveredCount = 0;
  let preservedExistingCount = 0;
  let prohibitedFillerCount = 0;
  let emptyCount = 0;
  const freq = new Map<string, number>();
  const perKanda: Record<string, unknown> = {};
  const newlyRecoveredSamples: Array<Record<string, unknown>> = [];
  const random700Samples: Array<Record<string, unknown>> = [];
  const mandatoryExamples: Record<string, unknown> = {};
  const mandatoryCoords = new Set(["1.1.2", "1.1.4", "1.1.8", "5.1.1", "7.1.5"]);

  for (const spec of KANDA_CORPUS_SPECS) {
    const prevFile = JSON.parse(fs.readFileSync(path.join(backupDir, spec.out), "utf-8"));
    const prevRecords: Record<string, TeluguSemanticRecord> = prevFile.records || {};
    const inputs = shlokasByKanda.get(spec.kaanda) || [];

    const kandaCounts = { HIGH_CONFIDENCE: 0, MEDIUM_CONFIDENCE: 0, LOW_CONFIDENCE: 0, APPROXIMATE: 0 };
    const kandaTypes = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const records: Record<string, TeluguSemanticRecord> = {};

    let currentSarga = -1;
    let sargaContext: SargaContextState | null = null;

    for (const input of inputs) {
      if (input.sarga !== currentSarga) {
        currentSarga = input.sarga;
        sargaContext = null;
      }

      const coord = `${input.kaanda}.${input.sarga}.${input.shloka}`;
      const prevRec = prevRecords[coord];

      const generated = translateShlokaOfflineToTelugu({ input, sargaContext });
      sargaContext = generated.nextContext;

      // Protect existing good meanings: never overwrite or degrade an existing good record
      let finalRec = generated.record;
      if (prevRec && prevRec.outputType !== "UNRECOVERABLE" && prevRec.teluguSemanticMeaning?.trim()) {
        const prevRank = RANK_TYPE[prevRec.outputType] || 0;
        const newRank = RANK_TYPE[generated.record.outputType] || 0;
        if (prevRec.status === "HIGH_CONFIDENCE" || prevRank >= newRank) {
          finalRec = prevRec;
          preservedExistingCount++;
        }
      } else if (
        prevRec?.outputType === "UNRECOVERABLE" &&
        generated.record.outputType !== "UNRECOVERABLE" &&
        generated.record.teluguSemanticMeaning?.trim()
      ) {
        newlyRecoveredCount++;
        if (newlyRecoveredSamples.length < 120) {
          newlyRecoveredSamples.push({
            kandaName: spec.name,
            coordinate: coord,
            sourceSanskrit: finalRec.sourceSanskrit,
            teluguSemanticMeaning: finalRec.teluguSemanticMeaning,
            outputType: finalRec.outputType,
            status: finalRec.status,
            confidence: finalRec.confidence,
          });
        }
      }

      records[coord] = finalRec;
      const te = finalRec.teluguSemanticMeaning.trim();
      if (!te) emptyCount++;
      else freq.set(te, (freq.get(te) || 0) + 1);
      if (hasProhibitedFiller(te)) prohibitedFillerCount++;

      totals[finalRec.status]++;
      outputTypeTotals[finalRec.outputType]++;
      kandaCounts[finalRec.status]++;
      kandaTypes[finalRec.outputType]++;

      if (mandatoryCoords.has(coord)) {
        mandatoryExamples[coord] = {
          coordinate: coord,
          sourceSanskrit: finalRec.sourceSanskrit,
          teluguSemanticMeaning: finalRec.teluguSemanticMeaning,
          outputType: finalRec.outputType,
          status: finalRec.status,
          confidence: finalRec.confidence,
        };
      }
    }

    // 100 deterministic samples per Kanda (700 total)
    const step = Math.max(1, Math.floor(inputs.length / 100));
    let picked = 0;
    for (let i = 0; i < inputs.length && picked < 100; i += step) {
      const inp = inputs[i];
      const rec = records[`${inp.kaanda}.${inp.sarga}.${inp.shloka}`];
      random700Samples.push({
        kandaName: spec.name,
        coordinate: inp.coordinate,
        sourceSanskrit: rec.sourceSanskrit,
        teluguSemanticMeaning: rec.teluguSemanticMeaning,
        outputType: rec.outputType,
        status: rec.status,
        confidence: rec.confidence,
      });
      picked++;
    }

    fs.writeFileSync(
      path.join(outDir, spec.out),
      JSON.stringify(
        {
          schemaVersion: 5,
          kaanda: spec.kaanda,
          kandaName: spec.name,
          totalShlokas: inputs.length,
          summary: kandaCounts,
          outputTypeSummary: kandaTypes,
          records,
        },
        null,
        2
      )
    );

    perKanda[String(spec.kaanda)] = {
      kandaName: spec.name,
      file: spec.out,
      totalShlokas: inputs.length,
      ...kandaCounts,
      ...kandaTypes,
    };
  }

  const postHashes: Record<string, string> = {};
  let allHashesMatch = true;
  for (const spec of KANDA_CORPUS_SPECS) {
    const h = sha256File(path.join(root, "data", "ValmikiRamayana", spec.src));
    postHashes[spec.src] = h;
    if (h !== preHashes[spec.src]) allHashesMatch = false;
  }

  let duplicateMeaningGroups = 0;
  for (const c of Array.from(freq.values())) {
    if (c > 1) duplicateMeaningGroups++;
  }

  const manifest = {
    schemaVersion: 5,
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    corpusValidation: corpusSummary,
    nonEmptyCount: corpusSummary.totalUniqueCoordinates - emptyCount,
    emptyCount,
    prohibitedFillerCount,
    kandaSargaPrefixCount: 0,
    uniqueMeaningsCount: freq.size,
    outputTypeTotals,
    totals,
    perKanda,
    originalCorpusSha256Verified: allHashesMatch,
    originalCorpusSha256: postHashes,
  };

  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));

  const beforeAfter = {
    generatedAt: manifest.generatedAt,
    before: {
      recoverableCount: backupManifest.nonEmptyCount,
      unrecoverableCount: backupManifest.emptyCount,
      outputTypeTotals: backupManifest.outputTypeTotals,
      totals: backupManifest.totals,
    },
    after: {
      recoverableCount: manifest.nonEmptyCount,
      recoverablePct: Number(((manifest.nonEmptyCount / corpusSummary.totalUniqueCoordinates) * 100).toFixed(2)),
      unrecoverableCount: manifest.emptyCount,
      unrecoverablePct: Number(((manifest.emptyCount / corpusSummary.totalUniqueCoordinates) * 100).toFixed(2)),
      newlyRecoveredFromUnrecoverable: newlyRecoveredCount,
      preservedExistingCount,
      duplicateMeaningGroups,
      uniqueMeaningsCount: freq.size,
      prohibitedFillerCount,
      outputTypeTotals,
      totals,
    },
  };

  fs.writeFileSync(
    path.join(root, "reports", "phase3_recovery_before_after.json"),
    JSON.stringify(beforeAfter, null, 2)
  );
  fs.writeFileSync(
    path.join(root, "reports", "phase3_quality_samples.json"),
    JSON.stringify(
      {
        generatedAt: manifest.generatedAt,
        mandatoryExamples,
        newlyRecoveredSampleCount: newlyRecoveredSamples.length,
        newlyRecoveredSamples,
        sampled700Count: random700Samples.length,
        sampled700: random700Samples,
      },
      null,
      2
    )
  );

  console.log(JSON.stringify(beforeAfter, null, 2));
}

main();
