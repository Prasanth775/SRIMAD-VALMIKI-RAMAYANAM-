import fs from "node:fs";
import path from "node:path";

const a = JSON.parse(fs.readFileSync("data/translations/te_shloka_authoring.json", "utf8"));
const q = JSON.parse(fs.readFileSync("data/translations/te_shloka_authoring_queue.json", "utf8"));

const sargaMatchedCounts = new Map<string, number>();
for (const r of Object.values<any>(a.records)) {
  const ks = `${r.kanda}.${r.sarga}`;
  sargaMatchedCounts.set(ks, (sargaMatchedCounts.get(ks) || 0) + 1);
}

let zeroMatchedSarga = 0;
let hasMatchedInSarga = 0;
const emptySargas = new Set<string>();
for (const item of q.queue) {
  const ks = `${item.kanda}.${item.sarga}`;
  if ((sargaMatchedCounts.get(ks) || 0) === 0) {
    zeroMatchedSarga++;
    emptySargas.add(ks);
  } else {
    hasMatchedInSarga++;
  }
}

console.log(
  JSON.stringify(
    {
      verifiedBaseline: {
        schemaVersion: a.schemaVersion,
        totalRecords: a.totalRecords,
        byMatchType: a.summary.byMatchType,
        queueTotal: q.totalQueued,
      },
      pendingBreakdown: {
        zeroMatchedSarga,
        emptySargasCount: emptySargas.size,
        hasMatchedInSarga,
      },
      sampleEmptySarga: q.queue.filter((x: any) => emptySargas.has(`${x.kanda}.${x.sarga}`)).slice(0, 5).map((x: any) => ({
        c: x.coordinate,
        en: x.englishExplanation.slice(0, 120),
      })),
      sampleNonEmptySarga: q.queue.filter((x: any) => !emptySargas.has(`${x.kanda}.${x.sarga}`)).slice(0, 5).map((x: any) => ({
        c: x.coordinate,
        en: x.englishExplanation.slice(0, 120),
      })),
    },
    null,
    2
  )
);
