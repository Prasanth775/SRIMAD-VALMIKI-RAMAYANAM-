import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { SANSKRIT_VOCABULARY } from "../lib/nlp/shloka-explainer";
import { EXTRA_SANSKRIT_LEXICON } from "../lib/translation/sanskrit-morphology";
import { TELUGU_EPIC_LEXICON } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { EPIC_EN_LEXICON } from "../lib/offline-telugu-semantic-engine/bilingual-lexicon";

const root = process.cwd();
const reportsDir = path.join(root, "reports");
fs.mkdirSync(reportsDir, { recursive: true });

const TATPARYA_FILES: Record<number, string> = {
  1: "1_bala-kanda.json",
  2: "2_ayodhya-kanda.json",
  3: "3_aranya-kanda.json",
  4: "4_kishkindha-kanda.json",
  5: "5_sundara-kanda.json",
  6: "6_yuddha-kanda.json",
  7: "7_uttara-kanda.json",
};

function main() {
  const originalCorpusSha256: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    const buf = fs.readFileSync(path.join(root, "data", "ValmikiRamayana", spec.src));
    originalCorpusSha256[spec.src] = crypto.createHash("sha256").update(buf).digest("hex").toUpperCase();
  }

  let verifiedEnCount = 0;
  let needsReviewEnCount = 0;
  let verifiedTeCount = 0;
  let needsReviewTeCount = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const enP = path.join(root, "data", "shloka-tatparya", "en", TATPARYA_FILES[spec.kaanda]);
    if (fs.existsSync(enP)) {
      const recs = Object.values(JSON.parse(fs.readFileSync(enP, "utf-8")).records || {}) as any[];
      for (const r of recs) {
        if (r.tatparya?.trim()) {
          if (r.status === "VERIFIED") verifiedEnCount += 1;
          else if (r.status === "NEEDS_REVIEW") needsReviewEnCount += 1;
        }
      }
    }
    const teP = path.join(root, "data", "shloka-tatparya", "te", TATPARYA_FILES[spec.kaanda]);
    if (fs.existsSync(teP)) {
      const recs = Object.values(JSON.parse(fs.readFileSync(teP, "utf-8")).records || {}) as any[];
      for (const r of recs) {
        if (r.tatparya?.trim()) {
          if (r.status === "VERIFIED") verifiedTeCount += 1;
          else if (r.status === "NEEDS_REVIEW") needsReviewTeCount += 1;
        }
      }
    }
  }

  const kbLexPath = path.join(root, "data", "knowledge-base", "sanskrit_lexicon.json");
  const kbLex = fs.existsSync(kbLexPath) ? JSON.parse(fs.readFileSync(kbLexPath, "utf-8")) : { entries: {} };
  const kbEntries = Object.values(kbLex.entries || {}) as Array<{ en?: string | null; te?: string | null }>;
  const kbEnCount = kbEntries.filter((e) => e.en).length;
  const kbTeCount = kbEntries.filter((e) => e.te).length;

  const teHighConf = (() => {
    let n = 0;
    for (const spec of KANDA_CORPUS_SPECS) {
      const p = path.join(root, "data", "valmiki-telugu-semantic", spec.out);
      if (fs.existsSync(p)) {
        const recs = Object.values(JSON.parse(fs.readFileSync(p, "utf-8")).records || {}) as any[];
        n += recs.filter((r) => r.status === "HIGH_CONFIDENCE").length;
      }
    }
    return n;
  })();

  const inventory = {
    generatedAt: new Date().toISOString(),
    originalCorpusSha256,
    corpusSize: {
      totalUniqueShlokas: 22681,
      kandas: 7,
    },
    verifiedParallelPairs: {
      englishVerified: verifiedEnCount,
      englishNeedsReview: needsReviewEnCount,
      teluguVerified: verifiedTeCount,
      teluguNeedsReview: needsReviewTeCount,
      teluguHighConfidence: teHighConf,
      note: "Automatically generated THEMATIC/PARTIAL outputs are excluded from verified training pairs.",
    },
    localLexicons: {
      sanskritVocabularyCount: Object.keys(SANSKRIT_VOCABULARY).length,
      extraSanskritLexiconCount: Object.keys(EXTRA_SANSKRIT_LEXICON).length,
      teluguEpicLexiconCount: Object.keys(TELUGU_EPIC_LEXICON).length,
      epicEnLexiconCount: Object.keys(EPIC_EN_LEXICON).length,
      kbSanskritLexiconEnCount: kbEnCount,
      kbSanskritLexiconTeCount: kbTeCount,
    },
    assessment: {
      parallelDataSufficientForNeuralNMT: false,
      reason:
        "Only ~57-80 human-verified parallel shlokas exist per language. Deep neural NMT cannot be trained from scratch on <100 parallel sentences without external datasets. Therefore, the scientifically sound offline architecture is: (1) IBM Model 1 statistical lexical alignment on verified parallel pairs + lexicons, (2) Corpus-wide Sanskrit morphological, sandhi, samasa, vibhakti, dhatu, and clause-pattern induction across all 22,681 shlokas, and (3) Independent syntax-aware English & Telugu generation with n-gram/grammar candidate ranking.",
    },
  };

  fs.writeFileSync(path.join(reportsDir, "master_resource_inventory.json"), JSON.stringify(inventory, null, 2), "utf-8");
  console.log("MASTER RESOURCE INVENTORY COMPLETE");
  console.log(JSON.stringify(inventory.verifiedParallelPairs));
  console.log(JSON.stringify(inventory.localLexicons));
}

main();
