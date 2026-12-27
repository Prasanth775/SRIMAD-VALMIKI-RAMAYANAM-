import fs from "node:fs";
import path from "node:path";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";

const root = process.cwd();
const srcDir = path.join(root, "data", "valmiki-telugu-semantic");
const backupDir = path.join(root, "backups", "valmiki-telugu-semantic-pre-phase3");
fs.mkdirSync(backupDir, { recursive: true });

for (const f of fs.readdirSync(srcDir)) {
  if (f.endsWith(".json")) {
    fs.copyFileSync(path.join(srcDir, f), path.join(backupDir, f));
  }
}

const KANDA_FILES = [
  "1_balakanda.json", "2_ayodhyakanda.json", "3_aranyakanda.json",
  "4_kishkindhakanda.json", "5_sundarakanda.json", "6_yuddhakanda.json", "7_uttarakanda.json",
];

let totalUnrec = 0;
const categories = {
  zeroKnownTokens: 0,
  onlyStopwordsKnown: 0,
  hasSandhiCandidate: 0,
  hasLongCompound: 0,
  hasUnrecognizedVerbEnding: 0,
  hasUnresolvedInflection: 0,
};
const unknownTokenFreq = new Map<string, number>();
const endingFreq = new Map<string, number>();
const sampleUnrecoverable: Array<{ coordinate: string; sanskrit: string; unknownTokens: string[] }> = [];

for (const f of KANDA_FILES) {
  const data = JSON.parse(fs.readFileSync(path.join(srcDir, f), "utf-8"));
  for (const [coord, rec] of Object.entries(data.records || {}) as Array<[string, any]>) {
    if (rec.outputType !== "UNRECOVERABLE") continue;
    totalUnrec++;

    const toks = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(rec.sourceSanskrit));
    const known = toks.filter((t) => t.isKnown);
    const unknown = toks.filter((t) => !t.isKnown);

    if (known.length === 0) categories.zeroKnownTokens++;
    else categories.onlyStopwordsKnown++;

    if (unknown.some((t) => /[ऽोे]|श्च|श्छ|स्त|ाश्च|ैश्च|ापि|ेति|ोति/.test(t.normalized))) {
      categories.hasSandhiCandidate++;
    }
    if (unknown.some((t) => t.normalized.length >= 10)) {
      categories.hasLongCompound++;
    }
    if (unknown.some((t) => /(ति|न्ति|ते|न्ते|तु|न्तु|यति|यन्ति|त्वा|यात्|ष्यति|अत्|ऊचुः)$/.test(t.normalized))) {
      categories.hasUnrecognizedVerbEnding++;
    }
    if (unknown.some((t) => /(ः|म्|ऐः|एषु|आसु|आनाम्|आयाः|एण|आत्|आय|स्य)$/.test(t.normalized))) {
      categories.hasUnresolvedInflection++;
    }

    for (const u of unknown) {
      unknownTokenFreq.set(u.normalized, (unknownTokenFreq.get(u.normalized) || 0) + 1);
      const end2 = u.normalized.slice(-2);
      endingFreq.set(end2, (endingFreq.get(end2) || 0) + 1);
    }

    if (sampleUnrecoverable.length < 30) {
      sampleUnrecoverable.push({
        coordinate: coord,
        sanskrit: rec.sourceSanskrit,
        unknownTokens: unknown.map((u) => u.normalized),
      });
    }
  }
}

const topUnknownTokens = Array.from(unknownTokenFreq.entries())
  .sort((a, b) => b[1] - a[1])
  .slice(0, 80)
  .map(([token, count]) => ({ token, count }));

const topEndings = Array.from(endingFreq.entries())
  .sort((a, b) => b[1] - a[1])
  .slice(0, 30)
  .map(([ending, count]) => ({ ending, count }));

const report = {
  generatedAt: new Date().toISOString(),
  backupDirectory: "backups/valmiki-telugu-semantic-pre-phase3",
  totalUnrecoverable: totalUnrec,
  categories,
  topUnknownTokens,
  topEndings,
  sampleUnrecoverable,
};

fs.writeFileSync(
  path.join(root, "reports", "phase3_unrecoverable_analysis.json"),
  JSON.stringify(report, null, 2)
);

console.log(JSON.stringify({ totalUnrecoverable: totalUnrec, categories, top25Unknown: topUnknownTokens.slice(0, 25) }, null, 2));
