import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";

const root = process.cwd();
const outPath = path.join(root, "data", "knowledge-base", "phase13_lexical_kb.json");
const reportsDir = path.join(root, "reports");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.mkdirSync(reportsDir, { recursive: true });

function main() {
  const { shlokasByKanda } = loadAndValidateOriginalCorpus(root);
  const entries = new Map<string, {
    sanskritForm: string;
    normalizedForm: string;
    lemma: string;
    pos: string;
    enMeanings: string[];
    teMeanings: string[];
    frequency: number;
    confidence: number;
    sourceEvidence: string;
  }>();

  for (const spec of KANDA_CORPUS_SPECS) {
    for (const sh of shlokasByKanda.get(spec.kaanda) || []) {
      const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(sh.sourceSanskrit));
      for (const t of analyzed) {
        if (!t.isKnown) continue;
        const existing = entries.get(t.normalized);
        if (existing) {
          existing.frequency += 1;
          if (t.enMeaning && !existing.enMeanings.includes(t.enMeaning)) existing.enMeanings.push(t.enMeaning);
          if (t.teMeaning && !existing.teMeanings.includes(t.teMeaning)) existing.teMeanings.push(t.teMeaning);
        } else {
          entries.set(t.normalized, {
            sanskritForm: t.surface,
            normalizedForm: t.normalized,
            lemma: t.bestMorph?.stem || t.normalized,
            pos: t.bestMorph?.pos || "unknown",
            enMeanings: t.enMeaning ? [t.enMeaning] : [],
            teMeanings: t.teMeaning ? [t.teMeaning] : [],
            frequency: 1,
            confidence: t.bestMorph?.confidence ?? 0.75,
            sourceEvidence: t.bestMorph?.rule || "local_verified_lexicon",
          });
        }
      }
    }
  }

  const list = Array.from(entries.values()).sort((a, b) => b.frequency - a.frequency);
  fs.writeFileSync(
    outPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), totalResolvedUniqueForms: list.length, entries: list }, null, 2),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase13_lexical_kb_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalResolvedUniqueForms: list.length,
        top20Entries: list.slice(0, 20),
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 13 LEXICAL KB COMPLETE:", list.length, "unique resolved forms");
}

main();
