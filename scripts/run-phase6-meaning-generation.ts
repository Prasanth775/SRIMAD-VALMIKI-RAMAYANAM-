import fs from "node:fs";
import path from "node:path";
import { generatePadachheda } from "../lib/sanskrit-engine/padachheda";
import { analyzeAnvayaStructure } from "../lib/sanskrit-engine/anvaya-engine";
import { buildShlokaIMR } from "../lib/sanskrit-engine/context-engine";
import { reconstructLayeredMeaning } from "../lib/sanskrit-engine/meaning-reconstruction";
import {
  generateShlokaMeaningOutputs,
  type GeneratedShlokaMeaningRecord,
} from "../lib/sanskrit-engine/meaning-generator";
import { getShlokaTatparya } from "../lib/tatparya/tatparya-store";

const KANDA_SPECS = [
  { kandaNumber: 1, name: "Bala Kanda", slug: "bala-kanda", file: "1_balakanda.json" },
  { kandaNumber: 2, name: "Ayodhya Kanda", slug: "ayodhya-kanda", file: "2_ayodhyakanda.json" },
  { kandaNumber: 3, name: "Aranya Kanda", slug: "aranya-kanda", file: "3_aranyakanda.json" },
  { kandaNumber: 4, name: "Kishkindha Kanda", slug: "kishkindha-kanda", file: "4_kishkindhakanda.json" },
  { kandaNumber: 5, name: "Sundara Kanda", slug: "sundara-kanda", file: "5_sundarakanda.json" },
  { kandaNumber: 6, name: "Yuddha Kanda", slug: "yuddha-kanda", file: "6_yudhhakanda.json" },
  { kandaNumber: 7, name: "Uttara Kanda", slug: "uttara-kanda", file: "7_uttarakanda.json" },
];

function main() {
  const start = Date.now();
  const outRoot = path.join(process.cwd(), "data", "shloka-meanings");
  fs.mkdirSync(outRoot, { recursive: true });

  const enTotals = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_DRAFT: 0, UNAVAILABLE: 0, nonEmptyLiteral: 0 };
  const teTotals = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_DRAFT: 0, UNAVAILABLE: 0, nonEmptyLiteral: 0 };
  const sample100: GeneratedShlokaMeaningRecord[] = [];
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

    const kRecords: Record<string, GeneratedShlokaMeaningRecord> = {};
    const kEn = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_DRAFT: 0, UNAVAILABLE: 0 };
    const kTe = { VERIFIED: 0, NEEDS_REVIEW: 0, GENERATED_DRAFT: 0, UNAVAILABLE: 0 };

    const sampleStride = Math.max(1, Math.floor(uniqueRows.length / 15));
    let kSamples = 0;

    for (let i = 0; i < uniqueRows.length; i++) {
      const row = uniqueRows[i];
      const prev = i > 0 && uniqueRows[i - 1].sarga === row.sarga ? uniqueRows[i - 1] : null;
      const next = i < uniqueRows.length - 1 && uniqueRows[i + 1].sarga === row.sarga ? uniqueRows[i + 1] : null;

      const pad = generatePadachheda(row.text);
      const anv = analyzeAnvayaStructure(pad);
      const existingEn = getShlokaTatparya(spec.kandaNumber, row.sarga, row.shloka, "en");
      const existingTe = getShlokaTatparya(spec.kandaNumber, row.sarga, row.shloka, "te");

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
        hasVerifiedTatparya: existingEn.status === "VERIFIED",
      });

      const layered = reconstructLayeredMeaning({
        imr,
        padachheda: pad,
        anvaya: anv,
        verifiedMeaning: existingEn.status === "VERIFIED" ? existingEn.tatparya : null,
        verifiedTatparya:
          existingEn.status === "VERIFIED" || existingEn.status === "NEEDS_REVIEW"
            ? existingEn.tatparya
            : null,
      });

      const gen = generateShlokaMeaningOutputs({
        kanda: spec.kandaNumber,
        sarga: row.sarga,
        shloka: row.shloka,
        originalSanskrit: row.text,
        padachheda: pad,
        layered,
        existingEn,
        existingTe,
      });

      kRecords[row.coord] = gen;
      enTotals[gen.statusEn]++;
      teTotals[gen.statusTe]++;
      kEn[gen.statusEn]++;
      kTe[gen.statusTe]++;
      if (gen.literalMeaningEn) enTotals.nonEmptyLiteral++;
      if (gen.literalMeaningTe) teTotals.nonEmptyLiteral++;

      if (
        sample100.length < 100 &&
        kSamples < 15 &&
        (gen.statusEn !== "UNAVAILABLE" || i % sampleStride === 0)
      ) {
        sample100.push(gen);
        kSamples++;
      }
    }

    fs.writeFileSync(
      path.join(outRoot, `${spec.kandaNumber}_${spec.slug}.json`),
      JSON.stringify({ kandaNumber: spec.kandaNumber, kandaName: spec.name, records: kRecords }),
      "utf-8"
    );
    perKanda[spec.kandaNumber] = { kandaName: spec.name, total: uniqueRows.length, en: kEn, te: kTe };
  }

  fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "reports", "phase6_100_sample_inspection.json"),
    JSON.stringify({ count: sample100.length, samples: sample100 }, null, 2),
    "utf-8"
  );

  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - start,
    totalUniqueShlokas: 22681,
    enTotals,
    teTotals,
    perKanda,
  };
  fs.writeFileSync(
    path.join(process.cwd(), "reports", "phase6_meaning_generation_report.json"),
    JSON.stringify(report, null, 2),
    "utf-8"
  );

  console.log("PHASE 6 REPORT:", JSON.stringify({
    elapsedMs: report.elapsedMs,
    totalUniqueShlokas: report.totalUniqueShlokas,
    enTotals: report.enTotals,
    teTotals: report.teTotals,
    sampleCount: sample100.length,
  }, null, 2));
}

main();
