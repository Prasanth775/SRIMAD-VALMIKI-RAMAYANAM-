import fs from "node:fs";
import path from "node:path";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import {
  buildShlokaMeaningRepresentation,
  resolveEpithetOrName,
} from "../lib/sanskrit-engine/semantic-representation";
import { getShlokaTatparya } from "../lib/tatparya/tatparya-store";

const KANDA_SPECS = [
  { kandaNumber: 1, name: "Bala Kanda", file: "1_balakanda.json" },
  { kandaNumber: 2, name: "Ayodhya Kanda", file: "2_ayodhyakanda.json" },
  { kandaNumber: 3, name: "Aranya Kanda", file: "3_aranyakanda.json" },
  { kandaNumber: 4, name: "Kishkindha Kanda", file: "4_kishkindhakanda.json" },
  { kandaNumber: 5, name: "Sundara Kanda", file: "5_sundarakanda.json" },
  { kandaNumber: 6, name: "Yuddha Kanda", file: "6_yudhhakanda.json" },
  { kandaNumber: 7, name: "Uttara Kanda", file: "7_uttarakanda.json" },
];

function main() {
  const start = Date.now();
  const completeness = { COMPLETE: 0, PARTIAL: 0, INSUFFICIENT: 0 };
  let epithetTokensResolved = 0;
  let verbRootAnnotatedShlokas = 0;
  let verifiedGoldTotal = 0;
  let verifiedGoldWithActionOrAgent = 0;

  const perKanda: Record<string, any> = {};

  for (const spec of KANDA_SPECS) {
    const rows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", spec.file), "utf-8")
    ) as Array<{ kaanda: number | string; sarg: number; shloka: number; text: string }>;

    const uniqueRows: Array<{ sarga: number; shloka: number; coord: string; text: string }> = [];
    const seen = new Set<string>();
    for (const r of rows) {
      const coord = `${spec.kandaNumber}.${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      uniqueRows.push({ sarga: r.sarg, shloka: r.shloka, coord, text: r.text || "" });
    }

    const kStats = { kandaName: spec.name, shlokas: uniqueRows.length, COMPLETE: 0, PARTIAL: 0, INSUFFICIENT: 0 };

    for (let i = 0; i < uniqueRows.length; i++) {
      const row = uniqueRows[i];
      const prev = i > 0 && uniqueRows[i - 1].sarga === row.sarga ? uniqueRows[i - 1] : null;
      const next = i < uniqueRows.length - 1 && uniqueRows[i + 1].sarga === row.sarga ? uniqueRows[i + 1] : null;

      const pad = generatePadachheda(row.text);
      const anv = analyzeAnvayaStructure(pad);
      const tat = getShlokaTatparya(spec.kandaNumber, row.sarga, row.shloka, "en");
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
        hasVerifiedTatparya: tat.status === "VERIFIED",
      });

      const smr = buildShlokaMeaningRepresentation(imr, pad, anv);
      completeness[smr.uncertainty.completeness]++;
      kStats[smr.uncertainty.completeness]++;

      if (smr.mainAction?.root) verbRootAnnotatedShlokas++;
      for (const t of pad.tokenAnalyses) {
        if (resolveEpithetOrName(t.normalizedToken)) epithetTokensResolved++;
      }

      if (tat.status === "VERIFIED") {
        verifiedGoldTotal++;
        if (smr.mainAction || smr.agent) verifiedGoldWithActionOrAgent++;
      }
    }

    perKanda[spec.kandaNumber] = kStats;
  }

  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    totalShlokas: 22681,
    semanticRepresentationCompleteness: completeness,
    epithetTokensResolved,
    verbRootAnnotatedShlokas,
    goldStandardEval: {
      verifiedGoldTotal,
      verifiedGoldWithActionOrAgent,
      actionOrAgentRecallPercent: Number(
        ((verifiedGoldWithActionOrAgent / Math.max(1, verifiedGoldTotal)) * 100).toFixed(2)
      ),
    },
    perKanda,
  };

  fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "reports", "phase4_semantic_eval_report.json"),
    JSON.stringify(report, null, 2),
    "utf-8"
  );
  console.log("PHASE 4 EVAL:", JSON.stringify({
    elapsedMs: report.elapsedMs,
    semanticRepresentationCompleteness: report.semanticRepresentationCompleteness,
    epithetTokensResolved: report.epithetTokensResolved,
    verbRootAnnotatedShlokas: report.verbRootAnnotatedShlokas,
    goldStandardEval: report.goldStandardEval,
  }, null, 2));
}

main();
