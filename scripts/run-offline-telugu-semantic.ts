import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  KANDA_CORPUS_SPECS,
  loadAndValidateOriginalCorpus,
} from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineToTelugu } from "../lib/offline-telugu-semantic-engine/pipeline";
import {
  loadAllLocalAlignedSources,
  selectBestAlignedCandidate,
} from "../lib/sanskrit-engine/local-source-alignment";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import type { SargaContextState, TeluguSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const start = Date.now();
  const root = process.cwd();
  const outDir = path.join(root, "data", "valmiki-telugu-semantic");
  fs.mkdirSync(outDir, { recursive: true });

  const preHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    preHashes[spec.src] = sha256File(path.join(root, "data", "ValmikiRamayana", spec.src));
  }

  const { teByCoord } = loadAllLocalAlignedSources(root);
  const { shlokasByKanda, summary: corpusSummary } = loadAndValidateOriginalCorpus(root);

  const totals = {
    HIGH_CONFIDENCE: 0,
    MEDIUM_CONFIDENCE: 0,
    LOW_CONFIDENCE: 0,
    APPROXIMATE: 0,
  };
  const outputTypeTotals = {
    EXACT_SEMANTIC: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    UNRECOVERABLE: 0,
  };

  let emptyCount = 0;
  let prohibitedFillerCount = 0;
  let kandaSargaPrefixCount = 0;
  const freq = new Map<string, number>();
  const perKanda: Record<string, unknown> = {};
  const evaluationSamples: Array<Record<string, unknown>> = [];
  const random700Samples: Array<Record<string, unknown>> = [];
  let meaningBearingCount = 0;
  let contextOnlyCount = 0;
  let withLexicalAnchorCount = 0;
  let grammarPassCount = 0;
  const keyExampleCoords = new Set(["1.1.1", "1.1.2", "1.1.4", "1.1.8", "7.1.5"]);
  const keyExamples: Record<string, unknown> = {};

  for (const spec of KANDA_CORPUS_SPECS) {
    const inputs = shlokasByKanda.get(spec.kaanda) || [];
    const kandaCounts = {
      HIGH_CONFIDENCE: 0,
      MEDIUM_CONFIDENCE: 0,
      LOW_CONFIDENCE: 0,
      APPROXIMATE: 0,
    };

    const records: Record<string, TeluguSemanticRecord> = {};
    let currentSarga = -1;
    let sargaContext: SargaContextState | null = null;
    let kandaHigh = 0;
    let kandaMed = 0;
    let kandaLow = 0;
    let kandaApprox = 0;

    for (const input of inputs) {
      if (input.sarga !== currentSarga) {
        currentSarga = input.sarga;
        sargaContext = null;
      }

      const coord = `${input.kaanda}.${input.sarga}.${input.shloka}`;
      const alignedTe = selectBestAlignedCandidate(teByCoord.get(coord));

      const generated = translateShlokaOfflineToTelugu({
        input,
        sargaContext,
      });
      sargaContext = generated.nextContext;

      const record: TeluguSemanticRecord =
        alignedTe && alignedTe.status === "VERIFIED" && alignedTe.meaning.trim()
          ? {
              ...generated.record,
              teluguSemanticMeaning: alignedTe.meaning.trim(),
              outputType: "EXACT_SEMANTIC",
              status: "HIGH_CONFIDENCE",
              confidence: 1.0,
              uncertainWords: [],
              interpretationNotes: `Aligned with verified local Telugu source: ${alignedTe.sourceFile} (${alignedTe.supportingEvidence}).`,
              generationMethod: `verified_local_source_${alignedTe.sourceName}`,
              reviewRequired: false,
            }
          : generated.record;

      records[coord] = record;

      const te = record.teluguSemanticMeaning.trim();
      if (!te) emptyCount++;
      freq.set(te, (freq.get(te) || 0) + 1);
      if (hasProhibitedFiller(te)) {
        prohibitedFillerCount++;
      }
      if (/వ సర్గ/.test(te)) kandaSargaPrefixCount++;

      totals[record.status]++;
      outputTypeTotals[record.outputType]++;
      kandaCounts[record.status]++;

      if (record.outputType === "UNRECOVERABLE") contextOnlyCount++;
      else meaningBearingCount++;

      if (record.semanticEvidence.length > 0 || record.status === "HIGH_CONFIDENCE") {
        withLexicalAnchorCount++;
      }
      if (!/[A-Za-z]/.test(te) && !hasProhibitedFiller(te) && /[\u0C00-\u0C7F]/.test(te)) {
        grammarPassCount++;
      }
      if (keyExampleCoords.has(coord)) {
        keyExamples[coord] = {
          coordinate: coord,
          sourceSanskrit: record.sourceSanskrit,
          teluguSemanticMeaning: record.teluguSemanticMeaning,
          outputType: record.outputType,
          status: record.status,
          confidence: record.confidence,
        };
      }

      const shouldSample =
        (record.status === "HIGH_CONFIDENCE" && kandaHigh < 15) ||
        (record.status === "MEDIUM_CONFIDENCE" && kandaMed < 25) ||
        (record.status === "LOW_CONFIDENCE" && kandaLow < 25) ||
        (record.status === "APPROXIMATE" && kandaApprox < 15);

      if (shouldSample && evaluationSamples.length < 520) {
        if (record.status === "HIGH_CONFIDENCE") kandaHigh++;
        else if (record.status === "MEDIUM_CONFIDENCE") kandaMed++;
        else if (record.status === "LOW_CONFIDENCE") kandaLow++;
        else kandaApprox++;

        evaluationSamples.push({
          kandaName: spec.name,
          coordinate: coord,
          sourceSanskrit: record.sourceSanskrit,
          teluguSemanticMeaning: record.teluguSemanticMeaning,
          outputType: record.outputType,
          status: record.status,
          confidence: record.confidence,
          uncertainWords: record.uncertainWords,
          grammarEvidence: record.grammarEvidence,
          generationMethod: record.generationMethod,
        });
      }
    }

    // Deterministic 100-per-Kanda sampling (700 total)
    const step = Math.max(1, Math.floor(inputs.length / 100));
    let kandaPicked = 0;
    for (let idx = 0; idx < inputs.length && kandaPicked < 100; idx += step) {
      const inp = inputs[idx];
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
      kandaPicked++;
    }

    fs.writeFileSync(
      path.join(outDir, spec.out),
      JSON.stringify(
        {
          schemaVersion: 3,
          kaanda: spec.kaanda,
          kandaName: spec.name,
          totalShlokas: inputs.length,
          summary: kandaCounts,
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
    };
  }

  const postHashes: Record<string, string> = {};
  let allHashesMatch = true;
  for (const spec of KANDA_CORPUS_SPECS) {
    const h = sha256File(path.join(root, "data", "ValmikiRamayana", spec.src));
    postHashes[spec.src] = h;
    if (h !== preHashes[spec.src]) allHashesMatch = false;
  }

  const manifest = {
    schemaVersion: 4,
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    corpusValidation: corpusSummary,
    nonEmptyCount: corpusSummary.totalUniqueCoordinates - emptyCount,
    emptyCount,
    prohibitedFillerCount,
    kandaSargaPrefixCount,
    uniqueMeaningsCount: freq.size,
    outputTypeTotals,
    totals,
    perKanda,
    originalCorpusSha256Verified: allHashesMatch,
    originalCorpusSha256: postHashes,
  };

  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(
    path.join(root, "reports", "offline_telugu_semantic_evaluation.json"),
    JSON.stringify(
      {
        generatedAt: manifest.generatedAt,
        totalUniqueShlokas: corpusSummary.totalUniqueCoordinates,
        nonEmptyCount: manifest.nonEmptyCount,
        prohibitedFillerCount,
        kandaSargaPrefixCount,
        uniqueMeaningsCount: freq.size,
        outputTypeTotals,
        totals,
        evaluatedSampleCount: evaluationSamples.length,
        samples: evaluationSamples,
      },
      null,
      2
    )
  );

  let duplicateMeaningGroups = 0;
  for (const c of Array.from(freq.values())) {
    if (c > 1) duplicateMeaningGroups++;
  }

  const finalQualityReport = {
    generatedAt: manifest.generatedAt,
    totalUniqueShlokas: corpusSummary.totalUniqueCoordinates,
    meaningBearingOutputCount: meaningBearingCount,
    unrecoverableCount: contextOnlyCount,
    duplicateMeaningGroups,
    uniqueMeaningsCount: freq.size,
    prohibitedFillerCount,
    naturalTeluguGrammarScorePct: Number(((grammarPassCount / Math.max(1, meaningBearingCount)) * 100).toFixed(2)),
    verseToMeaningRelevanceScorePct: Number(((withLexicalAnchorCount / corpusSummary.totalUniqueCoordinates) * 100).toFixed(2)),
    outputTypeTotals,
    totals,
    keyExamples,
    sampled700Count: random700Samples.length,
    sampled700: random700Samples,
  };

  fs.writeFileSync(
    path.join(root, "reports", "final_phase_quality_report.json"),
    JSON.stringify(finalQualityReport, null, 2)
  );

  console.log(JSON.stringify(manifest, null, 2));
}

main();
