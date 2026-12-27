import fs from "node:fs";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";

const g = JSON.parse(fs.readFileSync("data/expert-reviews/gold_benchmark_7kandas.json", "utf-8"));
const testEntries = g.entries.filter((e: any) => e.split === "test").slice(0, 5);
for (const e of testEntries) {
  const [k, s, v] = e.coordinate.split(".").map(Number);
  const res = translateShlokaOfflineBilingual({
    input: {
      kaanda: k,
      kandaName: e.kandaName,
      sarga: s,
      shloka: v,
      coordinate: e.coordinate,
      sourceSanskrit: e.sourceSanskrit,
    },
    sargaContext: null,
  });
  console.log("=== " + e.coordinate + " ===");
  console.log("EN_TYPE:", res.bilingualRecord.englishOutputType, "TE_TYPE:", res.bilingualRecord.teluguOutputType);
  console.log("OUT_EN:", res.bilingualRecord.englishMeaning);
  console.log("OUT_TE:", res.bilingualRecord.teluguMeaning);
  console.log("GOLD_EN:", e.goldEn);
  console.log("GOLD_TE:", e.goldTe);
}
