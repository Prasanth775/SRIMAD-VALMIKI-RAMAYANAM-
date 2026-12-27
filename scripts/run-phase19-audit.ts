import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const OUT_DIR = path.join(ROOT, "reports", "phase19");

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const unresolvedFreq = new Map<string, number>();
  const endingFreq = new Map<string, number>();
  let totalTokens = 0;
  let resolvedTokens = 0;
  let unresolvedOccurrences = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const recs = Object.values(
      JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8")).records
    ) as BilingualSemanticRecord[];
    for (const r of recs) {
      const sup = r.supportingTokens || [];
      const unc = r.uncertainWords || [];
      totalTokens += sup.length + unc.length;
      resolvedTokens += sup.length;
      unresolvedOccurrences += unc.length;
      for (const u of unc) {
        unresolvedFreq.set(u, (unresolvedFreq.get(u) || 0) + 1);
        if (u.length >= 3) {
          const suf = u.slice(-2);
          endingFreq.set(suf, (endingFreq.get(suf) || 0) + 1);
        }
      }
    }
  }

  const top150Unresolved = Array.from(unresolvedFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 150)
    .map(([token, count]) => ({ token, count }));

  const top30Endings = Array.from(endingFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([ending, count]) => ({ ending, count }));

  fs.writeFileSync(
    path.join(OUT_DIR, "phase19_vocabulary_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalTokens,
        resolvedTokens,
        unresolvedOccurrences,
        uniqueUnresolvedTokens: unresolvedFreq.size,
        tokenResolutionPercent: Number(((resolvedTokens / Math.max(1, totalTokens)) * 100).toFixed(2)),
        top150Unresolved,
        top30Endings,
      },
      null,
      2
    )
  );

  console.log(`Total tokens: ${totalTokens} | Resolved: ${resolvedTokens} (${((resolvedTokens / totalTokens) * 100).toFixed(2)}%) | Unique unresolved: ${unresolvedFreq.size}`);
  console.log("Top 30 unresolved:", top150Unresolved.slice(0, 30).map((x) => `${x.token}(${x.count})`).join(", "));
}

main();
