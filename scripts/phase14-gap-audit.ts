import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";

const ROOT = process.cwd();
const PHASE13_DIR = path.join(ROOT, "backups", "phase14-pre", "bilingual");
const REPORTS_DIR = path.join(ROOT, "reports");

function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const enInsufCoords: string[] = [];
  const teInsufCoords: string[] = [];
  const unresolvedFreq = new Map<string, number>();
  const unresolvedSampleCoords = new Map<string, string[]>();
  const endingFreq = new Map<string, number>();

  let insufWith1Supporting = 0;
  let insufWith2Supporting = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const records = Object.values(
      JSON.parse(fs.readFileSync(path.join(PHASE13_DIR, spec.out), "utf-8")).records
    ) as Array<any>;
    for (const r of records) {
      const enInsuf = r.englishOutputType === "INSUFFICIENT_EVIDENCE";
      const teInsuf = r.teluguOutputType === "INSUFFICIENT_EVIDENCE";
      if (enInsuf) enInsufCoords.push(r.coordinate);
      if (teInsuf) teInsufCoords.push(r.coordinate);

      if (enInsuf || teInsuf) {
        const sup = (r.supportingTokens || []).length;
        if (sup === 1) insufWith1Supporting++;
        if (sup >= 2) insufWith2Supporting++;
        for (const u of r.uncertainWords || []) {
          unresolvedFreq.set(u, (unresolvedFreq.get(u) || 0) + 1);
          const list = unresolvedSampleCoords.get(u) || [];
          if (list.length < 5) list.push(r.coordinate);
          unresolvedSampleCoords.set(u, list);
          if (u.length >= 3) {
            const suf = u.slice(-2);
            endingFreq.set(suf, (endingFreq.get(suf) || 0) + 1);
          }
        }
      }
    }
  }

  const top100Unresolved = Array.from(unresolvedFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100)
    .map(([token, count]) => ({
      token,
      count,
      group: token.endsWith("र्")
        ? "final_r_sandhi"
        : token.endsWith("द्")
        ? "final_d_sandhi"
        : token.endsWith("म्") || token.endsWith("ः") || token.endsWith("ाः") || token.endsWith("भिः")
        ? "inflected_noun"
        : token.length >= 12
        ? "compound_or_sandhi"
        : "root_or_stem",
      sampleCoords: unresolvedSampleCoords.get(token) || [],
    }));

  const report = {
    generatedAt: new Date().toISOString(),
    enInsufficientCount: enInsufCoords.length,
    teInsufficientCount: teInsufCoords.length,
    insufWith1Supporting,
    insufWith2Supporting,
    distinctUnresolvedTokens: unresolvedFreq.size,
    top100Unresolved,
    top20Endings: Array.from(endingFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([ending, count]) => ({ ending, count })),
  };

  fs.writeFileSync(path.join(REPORTS_DIR, "phase14_gap_audit.json"), JSON.stringify(report, null, 2));
  console.log("EN INSUF:", enInsufCoords.length, "| TE INSUF:", teInsufCoords.length);
  console.log("Insuf with >=2 supporting:", insufWith2Supporting, "| with 1 supporting:", insufWith1Supporting);
  console.log("Top 20 unresolved:", top100Unresolved.slice(0, 20).map((x) => `${x.token}(${x.count})`).join(", "));
}

main();
