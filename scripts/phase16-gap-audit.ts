import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";

const ROOT = process.cwd();
const PHASE15_DIR = path.join(ROOT, "backups", "phase16-pre", "bilingual");
const REPORTS_DIR = path.join(ROOT, "reports");

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const tokFreq = new Map<string, number>();
  const endingFreq = new Map<string, number>();
  let enInsuf = 0;
  let teInsuf = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const recs = Object.values(
      JSON.parse(fs.readFileSync(path.join(PHASE15_DIR, spec.out), "utf-8")).records
    ) as Array<any>;
    for (const r of recs) {
      const enI = r.englishOutputType === "INSUFFICIENT_EVIDENCE";
      const teI = r.teluguOutputType === "INSUFFICIENT_EVIDENCE";
      if (enI) enInsuf++;
      if (teI) teInsuf++;
      if (enI || teI) {
        for (const u of r.uncertainWords || []) {
          tokFreq.set(u, (tokFreq.get(u) || 0) + 1);
          if (u.length >= 3) {
            const suf = u.slice(-2);
            endingFreq.set(suf, (endingFreq.get(suf) || 0) + 1);
          }
        }
      }
    }
  }

  const top100 = Array.from(tokFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100)
    .map(([token, count]) => ({ token, count }));

  const top25Endings = Array.from(endingFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([ending, count]) => ({ ending, count }));

  fs.writeFileSync(
    path.join(REPORTS_DIR, "phase16_gap_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), enInsuf, teInsuf, top100, top25Endings }, null, 2)
  );
  console.log({ enInsuf, teInsuf });
  console.log("Top 40 tokens in INSUF:", top100.slice(0, 40).map((x) => `${x.token}(${x.count})`).join(", "));
  console.log("Top 15 endings:", top25Endings.slice(0, 15).map((x) => `${x.ending}(${x.count})`).join(", "));
}

main();
