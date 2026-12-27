import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { reconstructSargaCompositionalMeanings } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";
import { extractTrustedHumanGoldDataset } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "first10-deep-teaching");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const initialHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    initialHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const first10 = (shlokasByKanda.get(1) || []).filter(
    (s) => s.sarga === 1 && s.shloka >= 1 && s.shloka <= 10
  );
  const goldStatus = extractTrustedHumanGoldDataset();
  const results = reconstructSargaCompositionalMeanings({
    shlokas: first10,
    split: "train",
    goldRecords: goldStatus.goldRecords,
  });

  const evaluated = results.map((r) => {
    const zeroUnresolved = r.unresolvedWords.length === 0;
    const allMorphKnown = r.wordMeanings.every((w) => w.pos && w.pos !== "unknown");
    const anvayaOk = r.anvaya.length > 0;
    const qcOk = r.qualityCheck.passed;
    const enOk = r.englishStatus === "COMPLETE_SUPPORTED" || r.englishStatus === "COMPLETE_VERIFIED";
    const teOk = r.teluguStatus === "COMPLETE_SUPPORTED" || r.teluguStatus === "COMPLETE_VERIFIED";
    const passed = zeroUnresolved && allMorphKnown && anvayaOk && qcOk && enOk && teOk;

    return {
      coordinate: r.coordinate,
      sourceSanskrit: r.sourceSanskrit,
      wordMeanings: r.wordMeanings,
      anvaya: r.anvaya,
      teluguMeaning: r.teluguMeaning,
      teluguStatus: r.teluguStatus,
      englishMeaning: r.englishMeaning,
      englishStatus: r.englishStatus,
      sargaContextUsed: r.sargaContextUsed,
      evidence: {
        groundedContentRatio: r.proposition.groundedContentRatio,
        unresolvedWords: r.unresolvedWords,
        qualityCheck: r.qualityCheck,
      },
      passed,
      independentlyVerified: r.humanVerified,
    };
  });

  const finalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    finalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const passedCount = evaluated.filter((e) => e.passed).length;

  fs.writeFileSync(
    path.join(OUT_DIR, "first10-report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        scope: "Bala Kanda 1.1.1 through 1.1.10 ONLY",
        totalEvaluated: evaluated.length,
        passedCount,
        independentlyVerifiedCount: evaluated.filter((e) => e.independentlyVerified).length,
        originalKandaSha256Verified: hashesUnchanged,
        items: evaluated,
      },
      null,
      2
    ),
    "utf-8"
  );

  const md = `# First 10 Shlokas Deep Teaching Report (1.1.1–1.1.10)

**Generated:** ${new Date().toISOString()}  
**Passed Software Evaluation:** ${passedCount} / ${evaluated.length}  
**Independently Human-Verified:** ${evaluated.filter((e) => e.independentlyVerified).length} / ${evaluated.length}  
**Original 7 Kanda SHA-256 Unchanged:** \`${hashesUnchanged}\`

${evaluated
  .map(
    (e) => `## ${e.coordinate} — ${e.passed ? "PASS" : "FAIL"} (Verified: ${e.independentlyVerified})
- **Sanskrit:** ${e.sourceSanskrit}
- **Anvaya:** ${e.anvaya.join(" → ")}
- **Telugu (${e.teluguStatus}):** ${e.teluguMeaning}
- **English (${e.englishStatus}):** ${e.englishMeaning}
- **Unresolved:** ${e.evidence.unresolvedWords.length === 0 ? "None" : e.evidence.unresolvedWords.join(", ")}`
  )
  .join("\n\n")}
`;
  fs.writeFileSync(path.join(OUT_DIR, "first10-summary.md"), md, "utf-8");

  console.log(`First-10 Deep Teaching Complete: Passed=${passedCount}/${evaluated.length} | Verified=0 | HashesOK=${hashesUnchanged}`);
}

main();
