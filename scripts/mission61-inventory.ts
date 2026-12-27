import fs from "node:fs";
import path from "node:path";
import { countTeluguWords } from "../lib/corpus/mission60-word-standard";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const doc = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8"));

let missing = 0;
let below20 = 0;
let range20_39 = 0;
let range40_60 = 0;
let above60 = 0;
let humanVerified = 0;
let machineAssisted = 0;

for (const r of Object.values<any>(doc.records)) {
  const isHuman = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";
  if (isHuman) humanVerified++;
  else machineAssisted++;

  const te = (r.teluguMeaning || "").trim();
  if (!te) {
    missing++;
    continue;
  }
  const wc = countTeluguWords(te);
  if (wc < 20) below20++;
  else if (wc <= 39) range20_39++;
  else if (wc <= 60) range40_60++;
  else above60++;
}

console.log(
  JSON.stringify(
    {
      schemaVersion: doc.schemaVersion,
      totalRecords: doc.totalRecords,
      missing,
      below20,
      range20_39,
      range40_60,
      above60,
      humanVerified,
      machineAssisted,
      byMatchType: doc.summary.byMatchType,
    },
    null,
    2
  )
);
