import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { BilingualSemanticRecord } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const OUT_DIR = path.join(ROOT, "reports", "recovery-mission");

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Audit 100 incomplete/disconnected/unnatural examples across all 7 Kandas
  const failures100: Array<Record<string, unknown>> = [];
  const rootCauseCounts: Record<string, number> = {
    missing_lexicon_or_compound: 0,
    no_finite_verb_fragment: 0,
    telugu_insufficient_while_en_recovered: 0,
    person_or_subject_mismatch: 0,
  };

  for (const spec of KANDA_CORPUS_SPECS) {
    const recs = Object.values(
      JSON.parse(fs.readFileSync(path.join(LIVE_DIR, spec.out), "utf-8")).records
    ) as BilingualSemanticRecord[];
    let kandaCount = 0;
    for (const r of recs) {
      if (kandaCount >= 15 && failures100.length >= 100) break;
      const enT = String(r.englishCompleteTier || r.englishOutputType);
      const teT = String(r.teluguCompleteTier || r.teluguOutputType);
      const isFail =
        teT === "INSUFFICIENT_EVIDENCE" ||
        teT === "LEXICAL_FRAGMENT" ||
        (teT === "PARTIAL" && (r.uncertainWords?.length || 0) >= 3);
      if (isFail && kandaCount < 15) {
        let rootCause = "missing_lexicon_or_compound";
        if (teT === "INSUFFICIENT_EVIDENCE" && enT !== "INSUFFICIENT_EVIDENCE") {
          rootCause = "telugu_insufficient_while_en_recovered";
        } else if (teT === "LEXICAL_FRAGMENT") {
          rootCause = "no_finite_verb_fragment";
        }
        rootCauseCounts[rootCause] = (rootCauseCounts[rootCause] || 0) + 1;
        failures100.push({
          coordinate: r.coordinate,
          kandaName: spec.name,
          sourceSanskrit: r.sourceSanskrit,
          grammarEvidence: r.grammarEvidence,
          englishOutputType: enT,
          englishMeaning: r.englishMeaning,
          teluguOutputType: teT,
          teluguMeaning: r.teluguMeaning,
          uncertainWords: r.uncertainWords,
          rootCause,
        });
        kandaCount++;
      }
    }
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "recovery_100_failure_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: failures100.length, rootCauseCounts, examples: failures100 }, null, 2)
  );

  // 2. Audit all local translation/knowledge directories
  const dirsToCheck = ["data/translations", "data/knowledge-base", "data/processed", "data/tatparya"];
  const localSources: Record<string, string[]> = {};
  for (const d of dirsToCheck) {
    const full = path.join(ROOT, d);
    localSources[d] = fs.existsSync(full) ? fs.readdirSync(full) : [];
  }
  fs.writeFileSync(
    path.join(OUT_DIR, "recovery_local_sources_audit.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), localSources }, null, 2)
  );

  // 3. Diagnose 1.1.23 specifically
  const r1123 = translateShlokaOfflineBilingual({
    input: {
      kaanda: 1,
      kandaName: "Bala Kanda",
      sarga: 1,
      shloka: 23,
      coordinate: "1.1.23",
      sourceSanskrit: "स सत्य वचनात् राजा धर्म पाशेन संयतः ।विवासयामास सुतम् रामम् दशरथः प्रियम् ॥१-१-२३॥",
    },
    sargaContext: null,
  });
  console.log("Audited failures:", failures100.length, rootCauseCounts);
  console.log("1.1.23 EN:", r1123.bilingualRecord.englishOutputType, r1123.bilingualRecord.englishMeaning);
  console.log("1.1.23 TE:", r1123.bilingualRecord.teluguOutputType, r1123.bilingualRecord.teluguMeaning);
  console.log("1.1.23 UNC:", r1123.bilingualRecord.uncertainWords);
}

main();
