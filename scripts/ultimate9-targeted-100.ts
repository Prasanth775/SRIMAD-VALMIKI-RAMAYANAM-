import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { BilingualSemanticRecord, ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const PHASE8_DIR = path.join(ROOT, "backups", "ultimate9-pre", "bilingual");

function main() {
  let tested = 0;
  let enImproved = 0;
  let teImproved = 0;
  let enRegressed = 0;
  let teRegressed = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const recs = Object.values(
      JSON.parse(fs.readFileSync(path.join(PHASE8_DIR, spec.out), "utf-8")).records
    ) as BilingualSemanticRecord[];
    const step = Math.max(1, Math.floor(recs.length / 15));
    for (let i = 0; i < recs.length && tested < spec.kaanda * 15 && tested < 100; i += step) {
      const prev = recs[i];
      const input: ValidatedShlokaInput = {
        kaanda: prev.kaanda,
        kandaName: spec.name,
        sarga: prev.sarga,
        shloka: prev.shloka,
        coordinate: prev.coordinate,
        sourceSanskrit: prev.sourceSanskrit,
      };
      const { bilingualRecord } = translateShlokaOfflineBilingual({ input, sargaContext: null });
      tested++;

      if (prev.englishOutputType === "UNRECOVERABLE" && bilingualRecord.englishOutputType !== "UNRECOVERABLE") {
        enImproved++;
      } else if (prev.englishOutputType !== "UNRECOVERABLE" && bilingualRecord.englishOutputType === "UNRECOVERABLE") {
        enRegressed++;
      }
      if (prev.teluguOutputType === "UNRECOVERABLE" && bilingualRecord.teluguOutputType !== "UNRECOVERABLE") {
        teImproved++;
      } else if (prev.teluguOutputType !== "UNRECOVERABLE" && bilingualRecord.teluguOutputType === "UNRECOVERABLE") {
        teRegressed++;
      }
    }
  }
  console.log({ tested, enImproved, teImproved, enRegressed, teRegressed });
}

main();
