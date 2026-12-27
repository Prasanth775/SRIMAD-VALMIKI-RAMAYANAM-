import fs from "node:fs";
import path from "node:path";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";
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

function initBucket() {
  return {
    total: 0,
    withMainAction: 0,
    withAgent: 0,
    withObject: 0,
    withRecipient: 0,
    withLocation: 0,
    withTime: 0,
    speechVerses: 0,
    agreementMatch: 0,
    contextLinked: 0,
    completeness: { COMPLETE: 0, PARTIAL: 0, INSUFFICIENT: 0 },
  };
}

function main() {
  const start = Date.now();
  const overall = initBucket();
  const goldVerified = initBucket();
  const heldOutNeedsReview = initBucket();
  const perKanda: Record<string, any> = {};
  const perSarga: Record<string, any> = {};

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

    const kBucket = { kandaName: spec.name, ...initBucket() };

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

      const layered = reconstructLayeredMeaning({
        imr,
        padachheda: pad,
        anvaya: anv,
        verifiedMeaning: tat.status === "VERIFIED" ? tat.tatparya : null,
        verifiedTatparya: tat.status === "VERIFIED" || tat.status === "NEEDS_REVIEW" ? tat.tatparya : null,
      });

      const rel = layered.relationships;
      const comp = layered.semanticRepresentation.uncertainty.completeness;

      const targets = [overall, kBucket];
      if (tat.status === "VERIFIED") targets.push(goldVerified);
      else if (tat.status === "NEEDS_REVIEW") targets.push(heldOutNeedsReview);

      for (const b of targets) {
        b.total++;
        if (rel.mainActionCandidates.length > 0) b.withMainAction++;
        if (rel.agentCandidates.length > 0) b.withAgent++;
        if (rel.objectCandidates.length > 0) b.withObject++;
        if (rel.recipientCandidates.length > 0) b.withRecipient++;
        if (rel.locationCandidates.length > 0) b.withLocation++;
        if (rel.timeCandidates.length > 0) b.withTime++;
        if (rel.speechEvent.isSpeech) b.speechVerses++;
        if (rel.agreementMatch) b.agreementMatch++;
        if (imr.prevCoordinate || imr.nextCoordinate) b.contextLinked++;
        b.completeness[comp]++;
      }

      const sKey = `${spec.kandaNumber}.${row.sarga}`;
      if (!perSarga[sKey]) perSarga[sKey] = { kanda: spec.kandaNumber, sarga: row.sarga, total: 0, withMainAction: 0, withAgent: 0 };
      perSarga[sKey].total++;
      if (rel.mainActionCandidates.length > 0) perSarga[sKey].withMainAction++;
      if (rel.agentCandidates.length > 0) perSarga[sKey].withAgent++;
    }

    perKanda[spec.kandaNumber] = kBucket;
  }

  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    overall,
    goldVerifiedEval: goldVerified,
    heldOutNeedsReviewEval: heldOutNeedsReview,
    perKanda,
    perSarga,
  };

  fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "reports", "phase5_meaning_reconstruction_report.json"),
    JSON.stringify(report, null, 2),
    "utf-8"
  );

  console.log("PHASE 5 REPORT:", JSON.stringify({
    elapsedMs: report.elapsedMs,
    overall: report.overall,
    goldVerifiedEval: report.goldVerifiedEval,
    heldOutNeedsReviewEval: report.heldOutNeedsReviewEval,
  }, null, 2));
}

main();
