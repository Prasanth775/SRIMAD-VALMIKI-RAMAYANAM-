import fs from "node:fs";
import path from "node:path";
import { tokenizeSanskritShloka } from "../lib/translation/local-sanskrit-nlp";
import { analyzeMorpheme, EXTRA_SANSKRIT_LEXICON } from "../lib/translation/sanskrit-morphology";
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

const KB_DIR = path.join(process.cwd(), "data", "knowledge-base");

function main() {
  fs.mkdirSync(KB_DIR, { recursive: true });

  const tokenFreq = new Map<string, number>();
  const tokenMorph = new Map<string, { role: string; en: string; te: string | null; source: string; confidence: number }>();
  const sargaIndex: Record<string, {
    kandaNumber: number;
    kandaName: string;
    sarga: number;
    shlokaCount: number;
    verifiedCount: number;
    needsReviewCount: number;
    pendingCount: number;
    sampleCoordinates: string[];
  }> = {};

  let totalUniqueShlokas = 0;
  let totalTokenOccurrences = 0;
  let resolvedTokenOccurrences = 0;

  for (const spec of KANDA_SPECS) {
    const rows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", spec.file), "utf-8")
    ) as Array<{ kaanda: number | string; sarg: number; shloka: number; text: string }>;

    const seen = new Set<string>();
    for (const r of rows) {
      const coord = `${spec.kandaNumber}.${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      totalUniqueShlokas++;

      const sKey = `${spec.kandaNumber}.${r.sarg}`;
      if (!sargaIndex[sKey]) {
        sargaIndex[sKey] = {
          kandaNumber: spec.kandaNumber,
          kandaName: spec.name,
          sarga: r.sarg,
          shlokaCount: 0,
          verifiedCount: 0,
          needsReviewCount: 0,
          pendingCount: 0,
          sampleCoordinates: [],
        };
      }
      const sEntry = sargaIndex[sKey];
      sEntry.shlokaCount++;
      if (sEntry.sampleCoordinates.length < 3) sEntry.sampleCoordinates.push(coord);

      const tRec = getShlokaTatparya(spec.kandaNumber, r.sarg, r.shloka, "en");
      if (tRec.status === "VERIFIED") sEntry.verifiedCount++;
      else if (tRec.status === "NEEDS_REVIEW") sEntry.needsReviewCount++;
      else sEntry.pendingCount++;

      const tokens = tokenizeSanskritShloka(r.text || "");
      for (const tok of tokens) {
        totalTokenOccurrences++;
        tokenFreq.set(tok, (tokenFreq.get(tok) || 0) + 1);

        if (!tokenMorph.has(tok)) {
          const extra = EXTRA_SANSKRIT_LEXICON[tok];
          if (extra) {
            tokenMorph.set(tok, {
              role: extra.grammaticalRole,
              en: extra.meaning,
              te: extra.te,
              source: "local_sanskrit_lexicon",
              confidence: 0.9,
            });
          } else {
            const morph = analyzeMorpheme(tok, {});
            if (morph && morph.englishMeaning) {
              tokenMorph.set(tok, {
                role: morph.grammaticalRole,
                en: morph.englishMeaning,
                te: morph.teluguMeaning,
                source: "sanskrit_morphology_analyzer",
                confidence: 0.75,
              });
            }
          }
        }
        if (tokenMorph.has(tok)) resolvedTokenOccurrences++;
      }
    }
  }

  const lexiconEntries = Array.from(tokenMorph.entries()).map(([token, info]) => ({
    token,
    frequencyInCorpus: tokenFreq.get(token) || 0,
    ...info,
  }));
  lexiconEntries.sort((a, b) => b.frequencyInCorpus - a.frequencyInCorpus);

  const stats = {
    generatedAt: new Date().toISOString(),
    totalUniqueShlokas,
    totalSargas: Object.keys(sargaIndex).length,
    uniqueCorpusTokens: tokenFreq.size,
    knownLexiconAndMorphTokens: lexiconEntries.length,
    uniqueTokenCoveragePercent: Number(((lexiconEntries.length / tokenFreq.size) * 100).toFixed(2)),
    totalTokenOccurrences,
    resolvedTokenOccurrences,
    occurrenceCoveragePercent: Number(((resolvedTokenOccurrences / totalTokenOccurrences) * 100).toFixed(2)),
  };

  fs.writeFileSync(path.join(KB_DIR, "sanskrit_lexicon.json"), JSON.stringify({ stats, entries: lexiconEntries }, null, 2), "utf-8");
  fs.writeFileSync(path.join(KB_DIR, "corpus_morphology_stats.json"), JSON.stringify(stats, null, 2), "utf-8");
  fs.writeFileSync(path.join(KB_DIR, "sarga_context_index.json"), JSON.stringify({ totalSargas: Object.keys(sargaIndex).length, sargas: sargaIndex }, null, 2), "utf-8");

  console.log("KB STATS:", JSON.stringify(stats, null, 2));
}

main();
