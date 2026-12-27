import fs from "node:fs";
import path from "node:path";
import { countTeluguWords, standardizeTeluguMeaningTo50WordRange } from "../lib/corpus/mission60-word-standard";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission60WordStandard() {
  const startTime = Date.now();
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };

  let updatedCount = 0;
  let in40To60 = 0;
  let below40 = 0;
  let above60 = 0;
  let humanVerifiedCount = 0;
  let machineAssistedCount = 0;
  let teluguValidCount = 0;
  let noEnglishFallbackCount = 0;

  const methodCounts: Record<string, number> = {};
  const kandaAudit: Record<number, { kanda: number; kandaName: string; total: number; in40To60: number; below40: number; above60: number }> = {};
  const alignmentSamples: Array<any> = [];
  const kandaSamples: Record<number, any> = {};

  const shardUpdates = new Map<string, Map<string, string>>();

  for (const r of Object.values(authoring.records)) {
    const isHuman = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";
    if (isHuman) humanVerifiedCount++;
    else machineAssistedCount++;

    const res = standardizeTeluguMeaningTo50WordRange({
      teluguMeaning: r.teluguMeaning || "",
      englishExplanation: r.englishExplanation || "",
      humanVerified: isHuman,
    });

    methodCounts[res.method] = (methodCounts[res.method] || 0) + 1;
    if (res.updated) {
      r.teluguMeaning = res.teluguMeaning;
      r.teluguExplanation = res.teluguMeaning;
      updatedCount++;
      const sk = `${r.kanda}_${r.sarga}.json`;
      const m = shardUpdates.get(sk) || new Map<string, string>();
      m.set(r.coordinate, res.teluguMeaning);
      shardUpdates.set(sk, m);
    }

    const wc = res.wordCount;
    if (wc >= 40 && wc <= 60) in40To60++;
    else if (wc < 40) below40++;
    else above60++;

    if (/[\u0C00-\u0C7F]/.test(r.teluguMeaning || "")) teluguValidCount++;
    if ((r.teluguMeaning || "").trim() !== (r.englishExplanation || "").trim()) noEnglishFallbackCount++;

    if (!kandaAudit[r.kanda]) {
      kandaAudit[r.kanda] = { kanda: r.kanda, kandaName: r.kandaName, total: 0, in40To60: 0, below40: 0, above60: 0 };
    }
    kandaAudit[r.kanda].total++;
    if (wc >= 40 && wc <= 60) kandaAudit[r.kanda].in40To60++;
    else if (wc < 40) kandaAudit[r.kanda].below40++;
    else kandaAudit[r.kanda].above60++;

    if (alignmentSamples.length < 35 && wc >= 40 && wc <= 60) {
      alignmentSamples.push({
        coordinate: r.coordinate,
        matchType: r.matchType,
        teluguWordCount: wc,
        englishExplanation: r.englishExplanation,
        teluguMeaning: r.teluguMeaning,
      });
    }
    if (!kandaSamples[r.kanda] && wc >= 40 && wc <= 60) {
      kandaSamples[r.kanda] = {
        kanda: r.kanda,
        kandaName: r.kandaName,
        coordinate: r.coordinate,
        matchType: r.matchType,
        teluguWordCount: wc,
        englishExplanation: r.englishExplanation,
        teluguMeaning: r.teluguMeaning,
      };
    }
  }

  // Update affected sarga shards
  for (const [shardFile, updatesMap] of Array.from(shardUpdates.entries())) {
    const sp = path.join(SARGA_INDEX_DIR, shardFile);
    if (!fs.existsSync(sp)) continue;
    const shard = JSON.parse(fs.readFileSync(sp, "utf8")) as Array<any>;
    for (const entry of shard) {
      const newTe = updatesMap.get(entry.coordinate);
      if (newTe) entry.teluguExplanation = newTe;
    }
    fs.writeFileSync(sp, JSON.stringify(shard), "utf8");
  }

  authoring.schemaVersion = 26;
  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

  const elapsedMs = Date.now() - startTime;
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission60-english-telugu-alignment.json"),
    JSON.stringify({ totalAligned: authoring.totalRecords, sampleAlignments: alignmentSamples }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission60-word-count-audit.json"),
    JSON.stringify(
      {
        totalProcessed: authoring.totalRecords,
        updatedCount,
        in40To60,
        below40,
        above60,
        methodCounts,
        kandaAudit: Object.values(kandaAudit).sort((a, b) => a.kanda - b.kanda),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission60-quality-report.json"),
    JSON.stringify(
      {
        totalRecords: authoring.totalRecords,
        teluguValidCount,
        noEnglishFallbackCount,
        humanVerifiedCount,
        machineAssistedCount,
        recordsNeedingReview: machineAssistedCount,
        kandaSamples: Object.values(kandaSamples).sort((a: any, b: any) => a.kanda - b.kanda),
        processingTimeMs: elapsedMs,
        memoryRssMb: memMb,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        totalProcessed: authoring.totalRecords,
        updatedCount,
        in40To60,
        below40,
        above60,
        methodCounts,
        teluguValidCount,
        noEnglishFallbackCount,
        humanVerifiedCount,
        machineAssistedCount,
        elapsedMs,
        memMb,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission60WordStandard();
}
