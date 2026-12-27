import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";
import { normalizeSanskritForCorrespondence } from "../lib/corpus/verified-telugu-lookup";
import type { Mission28MatchType } from "./mission28-generate-telugu-meanings";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const REVIEW_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission31-linguistic-accuracy-review.json"
);

const SEMANTIC_KANDA_FILES = [
  "1_balakanda.json",
  "2_ayodhyakanda.json",
  "3_aranyakanda.json",
  "4_kishkindhakanda.json",
  "5_sundarakanda.json",
  "6_yuddhakanda.json",
  "7_uttarakanda.json",
];

function isLowQualityBoilerplate(te: string): boolean {
  const clean = (te || "").trim();
  if (clean.length < 25) return true;
  if (/^రాజు,\s*ధర్మం\s*మరియు\s*శ్రీరాముని\s*ఉద్దేశించి\s*చెప్పారు\.?$/.test(clean)) return true;
  if (/^సర్గ\s*\d+\.\d+\s*సందర్భం:/.test(clean)) return true;
  return false;
}

const MATCH_PRIORITY: Record<Exclude<Mission28MatchType, "PENDING">, number> = {
  EXACT: 1,
  SEMANTIC: 2,
  THEMATIC: 3,
  STRONG_PARTIAL: 4,
  PARTIAL: 5,
};

export function runMission31DeepAuthoring() {
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    language: "te";
    description: string;
    totalRecords: number;
    summary: {
      totalUploadedRecords: number;
      byMatchType: Record<Mission28MatchType, number>;
      rejectedGenericCount?: number;
      repeatedExplanationsOver3x?: number;
    };
    records: Record<string, any>;
  };

  const preservedCount = Object.keys(authoring.records).length;

  // Build Kanda-wide Sanskrit prefix (18-char) index from extra semantic sources
  const extraDirs: Array<{
    dir: string;
    field: "teluguSemanticMeaning" | "teluguMeaning";
    typeField: "outputType" | "teluguOutputType";
    statusField: "status" | "teluguStatus";
  }> = [
    { dir: "data/valmiki-telugu-semantic", field: "teluguSemanticMeaning", typeField: "outputType", statusField: "status" },
    { dir: "data/valmiki-bilingual-semantic-expanded", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
    { dir: "data/valmiki-bilingual-semantic-phase27", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
    { dir: "data/valmiki-bilingual-semantic-recovery", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
    { dir: "data/valmiki-bilingual-semantic-final", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
  ];

  const kandaPrefixCandidates = Array.from({ length: 7 }, () => new Map<string, Array<{
    matchType: Exclude<Mission28MatchType, "PENDING">;
    teluguMeaning: string;
    sourceCoordinate: string;
    provenanceDataset: string;
    explanationEvidence: string;
    partialCoverageNote: string | null;
  }>>());

  for (const src of extraDirs) {
    for (let ki = 0; ki < 7; ki++) {
      const pFile = path.join(process.cwd(), src.dir, SEMANTIC_KANDA_FILES[ki]);
      if (!fs.existsSync(pFile)) continue;
      const d = JSON.parse(fs.readFileSync(pFile, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        const te = (r[src.field] || "").trim();
        if (!te || isLowQualityBoilerplate(te)) continue;
        const oType = r[src.typeField];
        const oStatus = r[src.statusField];
        let matchType: Exclude<Mission28MatchType, "PENDING"> | null = null;
        let note: string | null = null;
        if (oType === "EXACT_SEMANTIC" && oStatus === "HIGH_CONFIDENCE") matchType = "EXACT";
        else if (oType === "EXACT_SEMANTIC") matchType = "SEMANTIC";
        else if (oType === "THEMATIC") matchType = "THEMATIC";
        else if (oType === "PARTIAL") {
          matchType = te.length >= 60 ? "STRONG_PARTIAL" : "PARTIAL";
          note = `Partial Telugu coverage (${oType}); some lexical details remain unresolved.`;
        }
        if (!matchType) continue;

        const norm = normalizeSanskritForCorrespondence(r.sourceSanskrit || "");
        if (norm.length < 18) continue;
        const prefix = norm.slice(0, 18);
        const arr = kandaPrefixCandidates[ki].get(prefix) || [];
        arr.push({
          matchType,
          teluguMeaning: te,
          sourceCoordinate: coord,
          provenanceDataset: src.dir,
          explanationEvidence: `${src.dir} (${oType}/${oStatus}) Kanda-wide Sanskrit correspondence.`,
          partialCoverageNote: note,
        });
        kandaPrefixCandidates[ki].set(prefix, arr);
      }
    }
  }

  // Daily 365 approved Telugu life lessons by exact coordinate
  const dailyByCoord = new Map<string, { teLifeLesson: string; entryId: string; incidentTitleTe?: string }>();
  const dailyPath = path.join(process.cwd(), "data", "translations", "daily_365_life_lessons_te.json");
  if (fs.existsSync(dailyPath)) {
    const daily = JSON.parse(fs.readFileSync(dailyPath, "utf8")) as { entries?: Record<string, any> };
    for (const e of Object.values(daily.entries || {})) {
      if (e.reviewStatus === "approved" && e.coordinate && e.teLifeLesson?.trim()) {
        dailyByCoord.set(e.coordinate, {
          teLifeLesson: e.teLifeLesson.trim(),
          entryId: e.entryId,
          incidentTitleTe: e.incidentTitleTe,
        });
      }
    }
  }

  const recoveredRecords: Array<any> = [];
  const authoringQueue: Array<{
    coordinate: string;
    kanda: number;
    kandaName: string;
    sarga: number;
    shloka: number;
    uploadedSanskrit: string;
    englishExplanation: string;
    queueStatus: "AWAITING_GENUINE_EN_TO_TE_CONVERSION";
    batchNumber: number;
  }> = [];

  const kandas = getUploadedKandaIndexes();
  let newlyRecoveredKandaWide = 0;
  let newlyRecoveredDaily365 = 0;

  const byMatchType: Record<Mission28MatchType, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };

  const perKanda: Array<{
    kandaNumber: number;
    kandaName: string;
    total: number;
    EXACT: number;
    SEMANTIC: number;
    THEMATIC: number;
    STRONG_PARTIAL: number;
    PARTIAL: number;
    PENDING: number;
  }> = [];

  for (const k of kandas) {
    const kStats = {
      kandaNumber: k.kandaNumber,
      kandaName: k.name,
      total: 0,
      EXACT: 0,
      SEMANTIC: 0,
      THEMATIC: 0,
      STRONG_PARTIAL: 0,
      PARTIAL: 0,
      PENDING: 0,
    };

    for (const s of k.sargas) {
      const items = getUploadedSargaShlokas(k.kandaNumber, s.sargaNumber) || [];
      for (const item of items) {
        kStats.total++;

        // 1. Preserve existing Mission 30 records verbatim
        const existing = authoring.records[item.recordId];
        if (existing) {
          const mt = existing.matchType as Mission28MatchType;
          byMatchType[mt]++;
          kStats[mt]++;
          continue;
        }

        // 2. Try Kanda-wide Sanskrit correspondence (>= 18 chars)
        const norm = normalizeSanskritForCorrespondence(item.shlokaText);
        const prefix = norm.length >= 18 ? norm.slice(0, 18) : "";
        const candidates = prefix ? kandaPrefixCandidates[k.kandaNumber - 1].get(prefix) || [] : [];
        const sorted = candidates
          .slice()
          .sort((a, b) => {
            const p = MATCH_PRIORITY[a.matchType] - MATCH_PRIORITY[b.matchType];
            return p !== 0 ? p : b.teluguMeaning.length - a.teluguMeaning.length;
          });

        const best = sorted[0];
        if (best) {
          const mt = best.matchType;
          byMatchType[mt]++;
          kStats[mt]++;
          newlyRecoveredKandaWide++;
          const rec = {
            coordinate: item.recordId,
            kanda: item.kandaNumber,
            kandaName: item.kandaName,
            sarga: item.sargaNumber,
            shloka: item.shlokaNumber,
            uploadedSanskrit: item.shlokaText,
            englishTranslation: item.translation || "",
            englishExplanation: item.explanation || "",
            teluguTranslation: null,
            teluguExplanation: best.teluguMeaning,
            teluguMeaning: best.teluguMeaning,
            matchType: mt,
            sourceCoordinate: best.sourceCoordinate,
            sourceSanskritCorrespondence: true,
            explanationEvidence: best.explanationEvidence,
            contextUsed: "Kanda-wide shifted-Sarga Sanskrit match",
            conversionStatus: `MATCHED_${mt}`,
            reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
            authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
            partialCoverageNote: best.partialCoverageNote,
            provenance: {
              uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
              authoringMethod: "mission31_kanda_wide_recovery",
              sourceDataset: best.provenanceDataset,
              humanVerified: false,
            },
          };
          authoring.records[item.recordId] = rec;
          recoveredRecords.push(rec);
          continue;
        }

        // 3. Try Daily 365 approved Telugu life lesson for exact coordinate (THEMATIC)
        const dailyMatch = dailyByCoord.get(item.recordId);
        if (dailyMatch) {
          byMatchType.THEMATIC++;
          kStats.THEMATIC++;
          newlyRecoveredDaily365++;
          const rec = {
            coordinate: item.recordId,
            kanda: item.kandaNumber,
            kandaName: item.kandaName,
            sarga: item.sargaNumber,
            shloka: item.shlokaNumber,
            uploadedSanskrit: item.shlokaText,
            englishTranslation: item.translation || "",
            englishExplanation: item.explanation || "",
            teluguTranslation: null,
            teluguExplanation: dailyMatch.teLifeLesson,
            teluguMeaning: dailyMatch.teLifeLesson,
            matchType: "THEMATIC",
            sourceCoordinate: item.recordId,
            sourceSanskritCorrespondence: false,
            explanationEvidence: `Approved Daily 365 Telugu life lesson (${dailyMatch.entryId}) for coordinate ${item.recordId}.`,
            contextUsed: dailyMatch.incidentTitleTe || null,
            conversionStatus: "MATCHED_THEMATIC",
            reviewStatus: "VERIFIED",
            authoringStatus: "VERIFIED",
            partialCoverageNote: null,
            provenance: {
              uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
              authoringMethod: "mission31_daily365_thematic_recovery",
              sourceDataset: `data/translations/daily_365_life_lessons_te.json#${dailyMatch.entryId}`,
              humanVerified: true,
            },
          };
          authoring.records[item.recordId] = rec;
          recoveredRecords.push(rec);
          continue;
        }

        // 4. Otherwise remain PENDING and enqueue for genuine English-to-Telugu conversion
        byMatchType.PENDING++;
        kStats.PENDING++;
        authoringQueue.push({
          coordinate: item.recordId,
          kanda: item.kandaNumber,
          kandaName: item.kandaName,
          sarga: item.sargaNumber,
          shloka: item.shlokaNumber,
          uploadedSanskrit: item.shlokaText,
          englishExplanation: item.explanation || "",
          queueStatus: "AWAITING_GENUINE_EN_TO_TE_CONVERSION",
          batchNumber: Math.floor(authoringQueue.length / 50) + 1,
        });
      }
    }
    perKanda.push(kStats);
  }

  authoring.schemaVersion = 4;
  authoring.description =
    "Mission 31 Telugu Meaning / Explanation dataset preserving Mission 30 records + Kanda-wide shifted-Sarga Sanskrit & Daily 365 thematic recoveries.";
  authoring.totalRecords = Object.keys(authoring.records).length;
  authoring.summary = {
    ...authoring.summary,
    totalUploadedRecords: 23291,
    byMatchType,
  };

  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");
  fs.writeFileSync(
    QUEUE_PATH,
    JSON.stringify(
      {
        schemaVersion: 1,
        totalQueued: authoringQueue.length,
        batchSize: 50,
        totalBatches: Math.ceil(authoringQueue.length / 50),
        queue: authoringQueue,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Linguistic accuracy review on all newly recovered records
  const hasTelugu = (s: string) => /[\u0C00-\u0C7F]/.test(s || "");
  const reviewSummary = {
    preservedMission30Records: preservedCount,
    newlyRecoveredTotal: recoveredRecords.length,
    newlyRecoveredKandaWide,
    newlyRecoveredDaily365,
    teluguScriptPassCount: recoveredRecords.filter((r) => hasTelugu(r.teluguMeaning)).length,
    zeroEnglishFallbackPassCount: recoveredRecords.filter(
      (r) => r.teluguMeaning !== r.englishExplanation
    ).length,
    noBoilerplatePassCount: recoveredRecords.filter(
      (r) => !isLowQualityBoilerplate(r.teluguMeaning)
    ).length,
    remainingPendingQueue: authoringQueue.length,
    byMatchType,
    perKanda,
  };

  fs.writeFileSync(
    REVIEW_PATH,
    JSON.stringify({ reviewSummary, sampleRecovered: recoveredRecords.slice(0, 25) }, null, 2) + "\n",
    "utf8"
  );

  return reviewSummary;
}

if (require.main === module) {
  console.log(JSON.stringify(runMission31DeepAuthoring(), null, 2));
}
