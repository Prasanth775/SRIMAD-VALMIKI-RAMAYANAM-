import fs from "node:fs";
import path from "node:path";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";
import {
  generateSemanticMeaning,
  type GraphGlossEntry,
  type ProcessedMeaningEntry,
  type SargaRunningContext,
  type SemanticMeaningRecord,
} from "../lib/sanskrit-engine/semantic-meaning-engine";
import type { ShlokaTatparyaRecord } from "../lib/tatparya/tatparya-store";

interface RawRow {
  kaanda?: number | string;
  sarg?: number;
  shloka?: number;
  text?: string;
}

const KANDA_FILES = [
  { num: 1, name: "Bala Kanda", src: "1_balakanda.json", slug: "1_bala-kanda.json" },
  { num: 2, name: "Ayodhya Kanda", src: "2_ayodhyakanda.json", slug: "2_ayodhya-kanda.json" },
  { num: 3, name: "Aranya Kanda", src: "3_aranyakanda.json", slug: "3_aranya-kanda.json" },
  { num: 4, name: "Kishkindha Kanda", src: "4_kishkindhakanda.json", slug: "4_kishkindha-kanda.json" },
  { num: 5, name: "Sundara Kanda", src: "5_sundarakanda.json", slug: "5_sundara-kanda.json" },
  { num: 6, name: "Yuddha Kanda", src: "6_yudhhakanda.json", slug: "6_yuddha-kanda.json" },
  { num: 7, name: "Uttara Kanda", src: "7_uttarakanda.json", slug: "7_uttara-kanda.json" },
];

function loadGraphGlosses(root: string): Map<string, GraphGlossEntry> {
  const map = new Map<string, GraphGlossEntry>();
  const graphPath = path.join(root, "data", "knowledge-base", "semantic_evidence_graph.json");
  if (!fs.existsSync(graphPath)) return map;

  const raw = JSON.parse(fs.readFileSync(graphPath, "utf-8"));
  for (const node of raw.nodes || []) {
    const enCand = (node.englishMeaningCandidates || []).find(
      (c: { status: string; confidence: number; meaning: string }) => c.status === "VERIFIED"
    );
    const teCand = (node.teluguMeaningCandidates || []).find(
      (c: { status: string; confidence: number; meaning: string }) => c.status === "VERIFIED"
    );
    if (enCand || teCand) {
      map.set(node.originalForm, {
        en: enCand?.meaning || null,
        te: teCand?.meaning || null,
        confidence: Math.max(enCand?.confidence || 0, teCand?.confidence || 0),
        source: enCand?.source || teCand?.source || "semantic_evidence_graph",
      });
    }
  }
  return map;
}

function loadProcessedMeanings(root: string): Map<string, ProcessedMeaningEntry> {
  const map = new Map<string, ProcessedMeaningEntry>();
  const procPath = path.join(root, "data", "processed", "ramayana_processed.json");
  if (!fs.existsSync(procPath)) return map;

  const proc = JSON.parse(fs.readFileSync(procPath, "utf-8"));
  for (const entry of proc) {
    for (const s of entry.slokas || []) {
      const ref = (s.ref || "").trim();
      const meaning = (s.meaning || "").trim();
      if (ref && meaning && !map.has(ref)) {
        map.set(ref, {
          meaning,
          source: `ramayana_processed:${entry.id || "local"}`,
        });
      }
    }
  }
  return map;
}

function main() {
  const start = Date.now();
  const root = process.cwd();
  const outDir = path.join(root, "data", "shloka-semantic-meanings");
  fs.mkdirSync(outDir, { recursive: true });

  const graphGlosses = loadGraphGlosses(root);
  const processedMeanings = loadProcessedMeanings(root);

  const enTotals = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_SEMANTIC_DRAFT: 0, INSUFFICIENT_EVIDENCE: 0 };
  const teTotals = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_SEMANTIC_DRAFT: 0, INSUFFICIENT_EVIDENCE: 0 };
  const frameTotals: Record<string, number> = {};
  let sargaContextUsedCount = 0;
  let totalUnique = 0;

  const perKanda: Record<string, unknown> = {};
  const inspectionSamples: SemanticMeaningRecord[] = [];
  const draftSamplesEn: SemanticMeaningRecord[] = [];
  const draftSamplesTe: SemanticMeaningRecord[] = [];
  const verifiedSamples: SemanticMeaningRecord[] = [];
  const insufficientSamples: SemanticMeaningRecord[] = [];

  for (const kf of KANDA_FILES) {
    const rawRows: RawRow[] = JSON.parse(
      fs.readFileSync(path.join(root, "data", "ValmikiRamayana", kf.src), "utf-8")
    );
    const enPack = JSON.parse(
      fs.readFileSync(path.join(root, "data", "shloka-tatparya", "en", kf.slug), "utf-8")
    );
    const tePack = JSON.parse(
      fs.readFileSync(path.join(root, "data", "shloka-tatparya", "te", kf.slug), "utf-8")
    );

    const uniqueRows: Array<{ k: number; s: number; v: number; coord: string; text: string }> = [];
    const seen = new Set<string>();
    for (const r of rawRows) {
      const k = kf.num;
      const s = Number(r.sarg);
      const v = Number(r.shloka);
      const coord = `${k}.${s}.${v}`;
      if (!seen.has(coord) && r.text) {
        seen.add(coord);
        uniqueRows.push({ k, s, v, coord, text: r.text });
      }
    }

    const kandaEn = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_SEMANTIC_DRAFT: 0, INSUFFICIENT_EVIDENCE: 0 };
    const kandaTe = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_SEMANTIC_DRAFT: 0, INSUFFICIENT_EVIDENCE: 0 };
    const outRecords: Record<string, SemanticMeaningRecord> = {};

    let currentSarga = -1;
    let sargaContext: SargaRunningContext | null = null;

    for (let i = 0; i < uniqueRows.length; i++) {
      const row = uniqueRows[i];
      if (row.s !== currentSarga) {
        currentSarga = row.s;
        sargaContext = null;
      }

      const prev = i > 0 && uniqueRows[i - 1].s === row.s ? uniqueRows[i - 1] : null;
      const next = i + 1 < uniqueRows.length && uniqueRows[i + 1].s === row.s ? uniqueRows[i + 1] : null;

      const existingEn: ShlokaTatparyaRecord = enPack.records[row.coord] || {
        kanda: row.k,
        sarga: row.s,
        shloka: row.v,
        coordinate: row.coord,
        language: "en",
        status: "PENDING",
        tatparya: "",
        source: "none",
      };
      const existingTe: ShlokaTatparyaRecord = tePack.records[row.coord] || {
        kanda: row.k,
        sarga: row.s,
        shloka: row.v,
        coordinate: row.coord,
        language: "te",
        status: "PENDING",
        tatparya: "",
        source: "none",
      };

      const pad = generatePadachheda(row.text);
      const anv = analyzeAnvayaStructure(pad);
      const imr = buildShlokaIMR({
        kanda: row.k,
        sarga: row.s,
        shloka: row.v,
        coordinate: row.coord,
        prevCoordinate: prev ? prev.coord : null,
        prevText: prev?.text,
        nextCoordinate: next ? next.coord : null,
        nextText: next?.text,
        padachheda: pad,
        anvaya: anv,
        hasVerifiedTatparya: existingEn.status === "VERIFIED",
      });
      const layered = reconstructLayeredMeaning({ imr, padachheda: pad, anvaya: anv });

      const { record, nextContext } = generateSemanticMeaning({
        kanda: row.k,
        sarga: row.s,
        shloka: row.v,
        originalSanskrit: row.text,
        padachheda: pad,
        layered,
        existingEn,
        existingTe,
        processedEn: processedMeanings.get(row.coord) || null,
        sargaContext,
        graphGlosses,
      });

      sargaContext = nextContext;
      outRecords[row.coord] = record;
      totalUnique++;

      enTotals[record.statusEn]++;
      teTotals[record.statusTe]++;
      kandaEn[record.statusEn]++;
      kandaTe[record.statusTe]++;
      frameTotals[record.frameType] = (frameTotals[record.frameType] || 0) + 1;
      if (record.usedSargaContext) sargaContextUsedCount++;

      if (record.statusEn === "VERIFIED" && verifiedSamples.length < 20) verifiedSamples.push(record);
      if (record.statusEn === "GENERATED_SEMANTIC_DRAFT" && draftSamplesEn.length < 40) draftSamplesEn.push(record);
      if (record.statusTe === "GENERATED_SEMANTIC_DRAFT" && draftSamplesTe.length < 25) draftSamplesTe.push(record);
      if (record.statusEn === "INSUFFICIENT_EVIDENCE" && insufficientSamples.length < 25) insufficientSamples.push(record);
    }

    fs.writeFileSync(
      path.join(outDir, kf.slug),
      JSON.stringify(
        {
          schemaVersion: 1,
          kandaNumber: kf.num,
          kandaName: kf.name,
          totalShlokas: uniqueRows.length,
          enSummary: kandaEn,
          teSummary: kandaTe,
          records: outRecords,
        },
        null,
        2
      )
    );

    perKanda[String(kf.num)] = {
      kandaName: kf.name,
      total: uniqueRows.length,
      en: kandaEn,
      te: kandaTe,
    };
  }

  // Combine deterministic 100-sample inspection set
  const seenSampleCoords = new Set<string>();
  for (const s of [...verifiedSamples, ...draftSamplesEn, ...draftSamplesTe, ...insufficientSamples]) {
    if (!seenSampleCoords.has(s.coordinate) && inspectionSamples.length < 100) {
      seenSampleCoords.add(s.coordinate);
      inspectionSamples.push(s);
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    totalUniqueShlokas: totalUnique,
    graphGlossCount: graphGlosses.size,
    processedMeaningsCount: processedMeanings.size,
    sargaContextUsedCount,
    frameTotals,
    enTotals,
    teTotals,
    perKanda,
  };

  fs.writeFileSync(
    path.join(root, "reports", "semantic_meaning_generation_report.json"),
    JSON.stringify(report, null, 2)
  );
  fs.writeFileSync(
    path.join(root, "reports", "semantic_meaning_100_sample_inspection.json"),
    JSON.stringify({ count: inspectionSamples.length, samples: inspectionSamples }, null, 2)
  );

  console.log(JSON.stringify(report, null, 2));
}

main();
