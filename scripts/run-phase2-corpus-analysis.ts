import fs from "node:fs";
import path from "node:path";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { getShlokaTatparya } from "../lib/tatparya/tatparya-store";

const KANDA_SPECS = [
  { kandaNumber: 1, name: "Bala Kanda", file: "1_balakanda.json" },
  { kandaNumber: 2, name: "Ayodhya Kanda", file: "2_ayodhyakanda.json" },
  { kandaNumber: 3, name: "Aranya Kanda", file: "3_aranyakanda.json" },
  { kandaNumber: 4, name: "Kishkindha Kanda", file: "4_kishkindhakanda.json" },
  { kandaNumber: 5, name: "Sundara Kanda", file: "5_sundarakanda.json" },
  { kandaNumber: 6, name: "Yuddha Kanda", file: "6_yudhhakanda.json" },
  { kandaNumber: 7, name: "Uttara Kanda", file: "7_uttarakanda.json" },
] as const;

function main() {
  const start = Date.now();
  let totalShlokas = 0;
  let totalTokens = 0;
  let knownLexiconTokens = 0;
  let morphResolvedTokens = 0;
  let sandhiCandidateTokens = 0;
  let padachhedaComplete = 0;
  let anvayaComplete = 0;
  let anvayaPartial = 0;
  let contextLinkedShlokas = 0;
  let sharedEntityShlokas = 0;

  const readinessTotals = {
    READY_FOR_GENERATION: 0,
    NEEDS_REVIEW: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };

  const goldEval = {
    verifiedSampleCount: 0,
    avgLexicalCoverage: 0,
    avgMorphologyCoverage: 0,
    readyCount: 0,
  };

  const perKanda: Record<string, any> = {};
  const perSarga: Record<string, any> = {};

  for (const spec of KANDA_SPECS) {
    const rawRows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", spec.file), "utf-8")
    ) as Array<{ kaanda: number | string; sarg: number; shloka: number; text: string }>;

    const uniqueRows: Array<{ sarga: number; shloka: number; coord: string; text: string }> = [];
    const seen = new Set<string>();
    for (const r of rawRows) {
      const coord = `${spec.kandaNumber}.${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      uniqueRows.push({ sarga: r.sarg, shloka: r.shloka, coord, text: r.text || "" });
    }

    const kStats = {
      kandaName: spec.name,
      uniqueShlokas: uniqueRows.length,
      totalTokens: 0,
      knownLexiconTokens: 0,
      morphResolvedTokens: 0,
      sandhiCandidateTokens: 0,
      padachhedaComplete: 0,
      anvayaComplete: 0,
      anvayaPartial: 0,
      readiness: { READY_FOR_GENERATION: 0, NEEDS_REVIEW: 0, INSUFFICIENT_EVIDENCE: 0 },
    };

    for (let i = 0; i < uniqueRows.length; i++) {
      const row = uniqueRows[i];
      const prev = i > 0 && uniqueRows[i - 1].sarga === row.sarga ? uniqueRows[i - 1] : null;
      const next = i < uniqueRows.length - 1 && uniqueRows[i + 1].sarga === row.sarga ? uniqueRows[i + 1] : null;

      const pad = generatePadachheda(row.text);
      const anv = analyzeAnvayaStructure(pad);
      const tatRec = getShlokaTatparya(spec.kandaNumber, row.sarga, row.shloka, "en");
      const hasVerified = tatRec.status === "VERIFIED";

      const imr = buildShlokaIMR({
        kanda: spec.kandaNumber,
        sarga: row.sarga,
        shloka: row.shloka,
        coordinate: row.coord,
        prevCoordinate: prev ? prev.coord : null,
        prevText: prev?.text,
        nextCoordinate: next ? next.coord : null,
        nextText: next?.text,
        padachheda: pad,
        anvaya: anv,
        hasVerifiedTatparya: hasVerified,
      });

      totalShlokas++;
      const tLen = pad.tokenAnalyses.length;
      const kLen = pad.tokenAnalyses.filter((t) => t.knownInLexicon).length;
      const mLen = pad.tokenAnalyses.filter((t) => t.knownInLexicon || t.morphCandidates.length > 0).length;
      const sLen = pad.sandhiSplitCount;

      totalTokens += tLen;
      knownLexiconTokens += kLen;
      morphResolvedTokens += mLen;
      sandhiCandidateTokens += sLen;

      kStats.totalTokens += tLen;
      kStats.knownLexiconTokens += kLen;
      kStats.morphResolvedTokens += mLen;
      kStats.sandhiCandidateTokens += sLen;

      if (pad.status === "complete") {
        padachhedaComplete++;
        kStats.padachhedaComplete++;
      }
      if (anv.status === "complete") {
        anvayaComplete++;
        kStats.anvayaComplete++;
      } else if (anv.status === "partial") {
        anvayaPartial++;
        kStats.anvayaPartial++;
      }
      if (imr.prevCoordinate || imr.nextCoordinate) contextLinkedShlokas++;
      if (imr.sharedContextEntities.length > 0) sharedEntityShlokas++;

      readinessTotals[imr.readiness]++;
      kStats.readiness[imr.readiness]++;

      const sKey = `${spec.kandaNumber}.${row.sarga}`;
      if (!perSarga[sKey]) {
        perSarga[sKey] = {
          kanda: spec.kandaNumber,
          sarga: row.sarga,
          shlokas: 0,
          READY_FOR_GENERATION: 0,
          NEEDS_REVIEW: 0,
          INSUFFICIENT_EVIDENCE: 0,
        };
      }
      perSarga[sKey].shlokas++;
      perSarga[sKey][imr.readiness]++;

      if (hasVerified) {
        goldEval.verifiedSampleCount++;
        goldEval.avgLexicalCoverage += imr.lexicalCoverage;
        goldEval.avgMorphologyCoverage += imr.morphologyCoverage;
        if (imr.readiness === "READY_FOR_GENERATION") goldEval.readyCount++;
      }
    }

    perKanda[spec.kandaNumber] = kStats;
  }

  if (goldEval.verifiedSampleCount > 0) {
    goldEval.avgLexicalCoverage = Number(
      (goldEval.avgLexicalCoverage / goldEval.verifiedSampleCount).toFixed(4)
    );
    goldEval.avgMorphologyCoverage = Number(
      (goldEval.avgMorphologyCoverage / goldEval.verifiedSampleCount).toFixed(4)
    );
  }

  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    totalShlokas,
    totalSargas: Object.keys(perSarga).length,
    totalTokens,
    knownLexiconTokens,
    unknownLexiconTokens: totalTokens - knownLexiconTokens,
    knownLexiconPercent: Number(((knownLexiconTokens / Math.max(1, totalTokens)) * 100).toFixed(2)),
    morphResolvedTokens,
    morphologyCoveragePercent: Number(((morphResolvedTokens / Math.max(1, totalTokens)) * 100).toFixed(2)),
    sandhiCandidateTokens,
    padachhedaCompleteShlokas: padachhedaComplete,
    padachhedaPartialShlokas: totalShlokas - padachhedaComplete,
    anvayaCompleteShlokas: anvayaComplete,
    anvayaPartialShlokas: anvayaPartial,
    anvayaInsufficientShlokas: totalShlokas - anvayaComplete - anvayaPartial,
    contextLinkedShlokas,
    sharedEntityShlokas,
    readinessTotals,
    goldStandardEval: goldEval,
    perKanda,
    perSarga,
  };

  fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "reports", "phase2_sanskrit_understanding_report.json"),
    JSON.stringify(report, null, 2),
    "utf-8"
  );

  console.log(
    JSON.stringify(
      {
        elapsedMs: report.elapsedMs,
        totalShlokas: report.totalShlokas,
        totalSargas: report.totalSargas,
        totalTokens: report.totalTokens,
        knownLexiconTokens: report.knownLexiconTokens,
        unknownLexiconTokens: report.unknownLexiconTokens,
        knownLexiconPercent: report.knownLexiconPercent,
        morphResolvedTokens: report.morphResolvedTokens,
        morphologyCoveragePercent: report.morphologyCoveragePercent,
        sandhiCandidateTokens: report.sandhiCandidateTokens,
        padachhedaCompleteShlokas: report.padachhedaCompleteShlokas,
        anvayaCompleteShlokas: report.anvayaCompleteShlokas,
        anvayaPartialShlokas: report.anvayaPartialShlokas,
        contextLinkedShlokas: report.contextLinkedShlokas,
        sharedEntityShlokas: report.sharedEntityShlokas,
        readinessTotals: report.readinessTotals,
        goldStandardEval: report.goldStandardEval,
      },
      null,
      2
    )
  );
}

main();
