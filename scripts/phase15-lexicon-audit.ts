import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const kbPath = path.join(root, "data", "knowledge-base", "phase13_lexical_kb.json");
const biDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
fs.mkdirSync(reportsDir, { recursive: true });

type LexStatus = "VERIFIED_LOCAL" | "STRONG_CORPUS_INFERENCE" | "WEAK_INFERENCE" | "UNRESOLVED";

function main() {
  const kb = JSON.parse(fs.readFileSync(kbPath, "utf-8"));
  const statusCounts: Record<LexStatus, number> = {
    VERIFIED_LOCAL: 0,
    STRONG_CORPUS_INFERENCE: 0,
    WEAK_INFERENCE: 0,
    UNRESOLVED: 0,
  };

  const classifiedEntries = kb.entries.map((e: any) => {
    let status: LexStatus = "UNRESOLVED";
    if (e.sourceEvidence === "telugu_epic_lexicon" || e.sourceEvidence === "local_verified_lexicon") {
      status = "VERIFIED_LOCAL";
    } else if (
      e.frequency >= 5 &&
      e.confidence >= 0.75 &&
      e.enMeanings?.length > 0 &&
      e.teMeanings?.length > 0
    ) {
      status = "STRONG_CORPUS_INFERENCE";
    } else if (e.enMeanings?.length > 0 || e.teMeanings?.length > 0) {
      status = "WEAK_INFERENCE";
    }
    statusCounts[status] += 1;
    return { ...e, status };
  });

  // Find top unresolved verbs & participles in unrecoverable verses
  const unresolvedVerbFreq = new Map<string, number>();
  const unresolvedAnyFreq = new Map<string, number>();

  for (const spec of KANDA_CORPUS_SPECS) {
    const kData = JSON.parse(fs.readFileSync(path.join(biDir, spec.out), "utf-8"));
    for (const rec of Object.values(kData.records) as BilingualSemanticRecord[]) {
      if (rec.englishOutputType !== "UNRECOVERABLE" && rec.teluguOutputType !== "UNRECOVERABLE") continue;
      const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(rec.sourceSanskrit));
      for (const t of analyzed) {
        if (t.isKnown) continue;
        if (t.normalized.length >= 4) {
          unresolvedAnyFreq.set(t.normalized, (unresolvedAnyFreq.get(t.normalized) || 0) + 1);
          if (/(ति|न्ति|ते|न्ते|तु|न्तु|त्|यात्|स्यति|ष्यति|यते|यन्ते|त्वा)$/.test(t.normalized)) {
            unresolvedVerbFreq.set(t.normalized, (unresolvedVerbFreq.get(t.normalized) || 0) + 1);
          }
        }
      }
    }
  }

  const topUnresolvedVerbs = Array.from(unresolvedVerbFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([token, count]) => ({ token, count }));

  const topUnresolvedTokens = Array.from(unresolvedAnyFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([token, count]) => ({ token, count }));

  fs.writeFileSync(
    path.join(reportsDir, "phase15_lexicon_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalEntries: classifiedEntries.length,
        statusCounts,
        topUnresolvedVerbs,
        topUnresolvedTokens,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 15 LEXICON AUDIT COMPLETE:", statusCounts);
  console.log("Top 15 unresolved verbs:", topUnresolvedVerbs.slice(0, 15));
  console.log("Top 15 unresolved tokens:", topUnresolvedTokens.slice(0, 15));
}

main();
