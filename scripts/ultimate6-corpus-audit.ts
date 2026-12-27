import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";

const ROOT = process.cwd();
const BASELINE_DIR = path.join(ROOT, "backups", "ultimate6-pre", "bilingual");
const REPORTS_DIR = path.join(ROOT, "reports");

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  let enUnrecoverable = 0;
  let teUnrecoverable = 0;
  let enUnrecWith2PlusSupporting = 0;
  let teUnrecWith2PlusSupporting = 0;
  let enUnrecWith4PlusSupporting = 0;
  let teUnrecWith4PlusSupporting = 0;

  const tokenFreqAll = new Map<string, number>();
  const tokenCoords = new Map<string, string[]>();
  const unknownTokenFreq = new Map<string, number>();
  const suffixFreq = new Map<string, number>();

  for (const spec of KANDA_CORPUS_SPECS) {
    const p = path.join(BASELINE_DIR, spec.out);
    const recs = Object.values(JSON.parse(fs.readFileSync(p, "utf-8")).records) as Array<any>;
    for (const r of recs) {
      const supCount = Array.isArray(r.supportingTokens) ? r.supportingTokens.length : 0;
      for (const t of r.supportingTokens || []) {
        tokenFreqAll.set(t, (tokenFreqAll.get(t) || 0) + 1);
      }
      for (const u of r.uncertainWords || []) {
        unknownTokenFreq.set(u, (unknownTokenFreq.get(u) || 0) + 1);
        const list = tokenCoords.get(u) || [];
        if (list.length < 5) list.push(r.coordinate);
        tokenCoords.set(u, list);
        if (u.length >= 4) {
          const suf = u.slice(-2);
          suffixFreq.set(suf, (suffixFreq.get(suf) || 0) + 1);
        }
      }
      if (r.englishOutputType === "UNRECOVERABLE") {
        enUnrecoverable++;
        if (supCount >= 2) enUnrecWith2PlusSupporting++;
        if (supCount >= 4) enUnrecWith4PlusSupporting++;
      }
      if (r.teluguOutputType === "UNRECOVERABLE") {
        teUnrecoverable++;
        if (supCount >= 2) teUnrecWith2PlusSupporting++;
        if (supCount >= 4) teUnrecWith4PlusSupporting++;
      }
    }
  }

  const topUnknown = Array.from(unknownTokenFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 120)
    .map(([token, count]) => ({ token, count, sampleCoords: tokenCoords.get(token) || [] }));

  const topSuffixes = Array.from(suffixFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([suffix, count]) => ({ suffix, count }));

  const corpusLearningReport = {
    generatedAt: new Date().toISOString(),
    phase5Baseline: {
      enUnrecoverable,
      teUnrecoverable,
      enUnrecWith2PlusSupporting,
      teUnrecWith2PlusSupporting,
      enUnrecWith4PlusSupporting,
      teUnrecWith4PlusSupporting,
    },
    topUnknownTokens: topUnknown,
    topUnknownEndings: topSuffixes,
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_corpus_learning_report.json"),
    JSON.stringify(corpusLearningReport, null, 2)
  );

  // Occurrence index summary from existing KB
  const idxPath = path.join(ROOT, "data", "knowledge-base", "ultimate3_occurrence_lemma_index.json");
  let idxCount = 0;
  if (fs.existsSync(idxPath)) {
    const idx = JSON.parse(fs.readFileSync(idxPath, "utf-8"));
    idxCount = idx.totalUniqueNormalizedForms || (idx.entries || []).length || 0;
  }

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate6_occurrence_index_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        indexedUniqueNormalizedForms: idxCount,
        distinctUnknownFormsInPhase5: unknownTokenFreq.size,
        distinctKnownSupportingFormsInPhase5: tokenFreqAll.size,
      },
      null,
      2
    )
  );

  console.log("EN Unrecoverable:", enUnrecoverable, "| >=2 supporting:", enUnrecWith2PlusSupporting, "| >=4 supporting:", enUnrecWith4PlusSupporting);
  console.log("TE Unrecoverable:", teUnrecoverable, "| >=2 supporting:", teUnrecWith2PlusSupporting, "| >=4 supporting:", teUnrecWith4PlusSupporting);
  console.log("Top 25 unknown tokens:", topUnknown.slice(0, 25).map((x) => `${x.token}(${x.count})`).join(", "));
  console.log("Top 15 unknown endings:", topSuffixes.slice(0, 15).map((x) => `${x.suffix}(${x.count})`).join(", "));
}

main();
