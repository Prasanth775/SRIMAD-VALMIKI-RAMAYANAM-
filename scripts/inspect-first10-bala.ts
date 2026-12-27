import fs from "node:fs";
import { loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { reconstructSargaCompositionalMeanings } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

const { shlokasByKanda } = loadAndValidateOriginalCorpus();
const bala = (shlokasByKanda.get(1) || []).filter((s) => s.sarga === 1 && s.shloka >= 1 && s.shloka <= 10);

const gold = JSON.parse(fs.readFileSync("data/expert-reviews/gold_benchmark_7kandas.json", "utf-8"));
const goldMap = new Map<string, any>();
for (const e of gold.entries || []) goldMap.set(e.coordinate, e);

const results = reconstructSargaCompositionalMeanings({ shlokas: bala, split: "train" });

for (const r of results) {
  const g = goldMap.get(r.coordinate);
  console.log(`\n=== ${r.coordinate} ===`);
  console.log("SA:", r.sourceSanskrit);
  console.log("WORDS:", r.wordMeanings.map((w) => `${w.word}[${w.pos}${w.vibhakti ? `:v${w.vibhakti}` : ""}]=en:${w.englishGloss || "NULL"}|te:${w.teluguGloss || "NULL"}(${w.provenance})`).join(" ; "));
  console.log("ANVAYA:", r.anvaya.join(" -> "));
  console.log("EN (" + r.englishStatus + "):", r.englishMeaning);
  console.log("TE (" + r.teluguStatus + "):", r.teluguMeaning);
  console.log("UNRESOLVED:", r.unresolvedWords.join(", "));
  if (g) {
    console.log("GOLD_EN:", g.goldEn);
    console.log("GOLD_TE:", g.goldTe);
  }
}
