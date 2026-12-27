import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";

const root = process.cwd();
const kbDir = path.join(root, "data", "knowledge-base");
const reportsDir = path.join(root, "reports");
fs.mkdirSync(kbDir, { recursive: true });
fs.mkdirSync(reportsDir, { recursive: true });

function main() {
  const { shlokasByKanda } = loadAndValidateOriginalCorpus(root);

  const lemmaIndex = new Map<string, { count: number; kandas: Set<number>; sampleCoords: string[]; forms: Set<string> }>();
  const dhatuFamilies = new Map<string, { count: number; forms: Set<string>; lakaras: Set<string>; sampleCoords: string[] }>();
  const phraseFreq = new Map<string, number>();

  let totalTokens = 0;
  let uniqueNormalized = new Set<string>();

  for (const spec of KANDA_CORPUS_SPECS) {
    for (const sh of shlokasByKanda.get(spec.kaanda) || []) {
      const raw = tokenizeSanskritShloka(sh.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(raw);
      totalTokens += analyzed.length;

      for (let i = 0; i < raw.length - 1; i++) {
        const bg = `${raw[i].normalized} ${raw[i + 1].normalized}`;
        phraseFreq.set(bg, (phraseFreq.get(bg) || 0) + 1);
      }

      for (const tok of analyzed) {
        uniqueNormalized.add(tok.normalized);
        const lemma = tok.bestMorph?.stem || tok.normalized;
        let lEntry = lemmaIndex.get(lemma);
        if (!lEntry) {
          lEntry = { count: 0, kandas: new Set(), sampleCoords: [], forms: new Set() };
          lemmaIndex.set(lemma, lEntry);
        }
        lEntry.count += 1;
        lEntry.kandas.add(spec.kaanda);
        lEntry.forms.add(tok.normalized);
        if (lEntry.sampleCoords.length < 5) lEntry.sampleCoords.push(sh.coordinate);

        if (tok.bestMorph?.dhatu) {
          const dh = tok.bestMorph.dhatu;
          let dEntry = dhatuFamilies.get(dh);
          if (!dEntry) {
            dEntry = { count: 0, forms: new Set(), lakaras: new Set(), sampleCoords: [] };
            dhatuFamilies.set(dh, dEntry);
          }
          dEntry.count += 1;
          dEntry.forms.add(tok.normalized);
          if (tok.bestMorph.lakara) dEntry.lakaras.add(tok.bestMorph.lakara);
          if (dEntry.sampleCoords.length < 5) dEntry.sampleCoords.push(sh.coordinate);
        }
      }
    }
  }

  const dhatuList = Array.from(dhatuFamilies.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([dhatu, info]) => ({
      dhatu,
      occurrences: info.count,
      attestedFormsCount: info.forms.size,
      attestedForms: Array.from(info.forms).slice(0, 20),
      lakaras: Array.from(info.lakaras),
      sampleCoords: info.sampleCoords,
    }));

  const topRepeatedPhrases = Array.from(phraseFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 80)
    .map(([phrase, count]) => ({ phrase, count }));

  const crossKandaLemmas = Array.from(lemmaIndex.entries())
    .filter(([, v]) => v.kandas.size >= 5)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 100)
    .map(([lemma, v]) => ({
      lemma,
      occurrences: v.count,
      kandaCount: v.kandas.size,
      formsCount: v.forms.size,
      sampleCoords: v.sampleCoords,
    }));

  fs.writeFileSync(
    path.join(kbDir, "ultimate2_dhatu_families.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), dhatuCount: dhatuList.length, families: dhatuList }, null, 2),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate2_corpus_discovery.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalShlokas: 22681,
        totalTokensAnalyzed: totalTokens,
        uniqueNormalizedForms: uniqueNormalized.size,
        uniqueLemmas: lemmaIndex.size,
        crossKandaLemmasCount: crossKandaLemmas.length,
        topCrossKandaLemmas: crossKandaLemmas.slice(0, 30),
        topRepeatedPhrases: topRepeatedPhrases.slice(0, 30),
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "ultimate2_dhatu_knowledge.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalDhatuFamilies: dhatuList.length, families: dhatuList }, null, 2),
    "utf-8"
  );

  console.log("ULTIMATE2 CORPUS MINING COMPLETE:", {
    totalTokens,
    uniqueNormalized: uniqueNormalized.size,
    uniqueLemmas: lemmaIndex.size,
    dhatuFamilies: dhatuList.length,
  });
}

main();
