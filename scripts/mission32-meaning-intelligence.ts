import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";
import type { Mission28MatchType } from "./mission28-generate-telugu-meanings";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");

/**
 * Sandhi-aware & Unicode-NFC Sanskrit normalizer:
 * - NFC normalization
 * - Removes dandas, digits, punctuation, spaces, avagraha (ऽ)
 * - Normalizes anusvara (ं) / final म् and visarga (ः) variants for robust comparison
 */
export function normalizeSanskritSandhiAware(text: string): string {
  return (text || "")
    .normalize("NFC")
    .replace(/[\s।॥\-0-9०-९.,;:!?'"()\[\]ऽ]/g, "")
    .replace(/ं/g, "म")
    .replace(/ः/g, "");
}

function isLowQualityBoilerplate(te: string): boolean {
  const clean = (te || "").trim();
  if (clean.length < 25) return true;
  if (/^రాజు,\s*ధర్మం\s*మరియు\s*శ్రీరాముని\s*ఉద్దేశించి\s*చెప్పారు\.?$/.test(clean)) return true;
  if (/^సర్గ\s*\d+\.\d+\s*సందర్భం:/.test(clean)) return true;
  return false;
}

const KNOWN_CHARACTERS = [
  "Rama",
  "Sita",
  "Lakshmana",
  "Hanuman",
  "Ravana",
  "Dasharatha",
  "Bharata",
  "Shatrughna",
  "Kaikeyi",
  "Kausalya",
  "Sumitra",
  "Sugriva",
  "Vali",
  "Vibhishana",
  "Jambavan",
  "Vishwamitra",
  "Vasishtha",
  "Narada",
  "Valmiki",
  "Indrajit",
  "Kumbhakarna",
  "Jatayu",
  "Maricha",
  "Shurpanakha",
  "Angada",
  "Tara",
  "Mandodari",
  "Janaka",
  "Guha",
  "Shabari",
];

function buildShlokaProfile(
  englishExplanation: string,
  sargaIndex: number,
  sargaTotal: number
): {
  characters: string[];
  dialogueCue: "SPEECH_OR_DIALOGUE" | "NARRATIVE";
  narrativePosition: "OPENING" | "MIDDLE" | "CLOSING";
} {
  const characters = KNOWN_CHARACTERS.filter((name) =>
    new RegExp(`\\b${name}\\b`, "i").test(englishExplanation || "")
  );
  const dialogueCue = /\b(said|spoke|asked|replied|addressed|told|answered|requested|exclaimed)\b/i.test(
    englishExplanation || ""
  )
    ? "SPEECH_OR_DIALOGUE"
    : "NARRATIVE";
  const ratio = sargaTotal > 1 ? sargaIndex / (sargaTotal - 1) : 0;
  const narrativePosition = ratio < 0.2 ? "OPENING" : ratio > 0.8 ? "CLOSING" : "MIDDLE";
  return { characters, dialogueCue, narrativePosition };
}

const SEMANTIC_KANDA_FILES = [
  "1_balakanda.json",
  "2_ayodhyakanda.json",
  "3_aranyakanda.json",
  "4_kishkindhakanda.json",
  "5_sundarakanda.json",
  "6_yuddhakanda.json",
  "7_uttarakanda.json",
];

const MATCH_PRIORITY: Record<Exclude<Mission28MatchType, "PENDING">, number> = {
  EXACT: 1,
  SEMANTIC: 2,
  THEMATIC: 3,
  STRONG_PARTIAL: 4,
  PARTIAL: 5,
};

export function runMission32Intelligence() {
  const tStart = performance.now();
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    language: "te";
    description: string;
    totalRecords: number;
    summary: {
      totalUploadedRecords: number;
      byMatchType: Record<Mission28MatchType, number>;
    };
    records: Record<string, any>;
  };

  // Scan remaining phase semantic directories with Sandhi-aware 18-char Sanskrit prefix
  const candidateDirs = [
    "data/valmiki-bilingual-semantic-candidate",
    "data/valmiki-bilingual-semantic-phase26",
    "data/valmiki-bilingual-semantic-phase24",
    "data/valmiki-bilingual-semantic-phase23",
    "data/valmiki-bilingual-semantic-expanded",
    "data/valmiki-bilingual-semantic-final",
    "data/valmiki-telugu-semantic",
  ];

  const kandaSandhiCandidates = Array.from({ length: 7 }, () => new Map<string, Array<{
    matchType: Exclude<Mission28MatchType, "PENDING">;
    teluguMeaning: string;
    sourceCoordinate: string;
    provenanceDataset: string;
    explanationEvidence: string;
    partialCoverageNote: string | null;
  }>>());

  for (const dir of candidateDirs) {
    for (let ki = 0; ki < 7; ki++) {
      const pFile = path.join(process.cwd(), dir, SEMANTIC_KANDA_FILES[ki]);
      if (!fs.existsSync(pFile)) continue;
      const d = JSON.parse(fs.readFileSync(pFile, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        const te = (r.teluguMeaning || r.teluguSemanticMeaning || "").trim();
        if (!te || isLowQualityBoilerplate(te)) continue;
        const oType = r.teluguOutputType || r.outputType;
        const oStatus = r.teluguStatus || r.status;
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

        const norm = normalizeSanskritSandhiAware(r.sourceSanskrit || "");
        if (norm.length < 18) continue;
        const prefix = norm.slice(0, 18);
        const arr = kandaSandhiCandidates[ki].get(prefix) || [];
        arr.push({
          matchType,
          teluguMeaning: te,
          sourceCoordinate: coord,
          provenanceDataset: dir,
          explanationEvidence: `${dir} (${oType}/${oStatus}) Sandhi-aware Sanskrit correspondence.`,
          partialCoverageNote: note,
        });
        kandaSandhiCandidates[ki].set(prefix, arr);
      }
    }
  }

  let newlyRecoveredSandhi = 0;
  const byMatchType: Record<Mission28MatchType, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };

  const authoringQueue: Array<any> = [];
  const kandas = getUploadedKandaIndexes();

  if (!fs.existsSync(SARGA_INDEX_DIR)) {
    fs.mkdirSync(SARGA_INDEX_DIR, { recursive: true });
  }

  let sargaShardsWritten = 0;

  for (const k of kandas) {
    for (const s of k.sargas) {
      const items = getUploadedSargaShlokas(k.kandaNumber, s.sargaNumber) || [];
      const shardRecords: Array<{
        coordinate: string;
        shloka: number;
        normalizedSanskrit: string;
        teluguTranslation: string | null;
        teluguExplanation: string | null;
        provenance: string;
        authoringStatus: string;
        matchType: string | null;
        partialCoverageNote: string | null;
      }> = [];

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        let rec = authoring.records[item.recordId];

        if (!rec) {
          const norm = normalizeSanskritSandhiAware(item.shlokaText);
          const prefix = norm.length >= 18 ? norm.slice(0, 18) : "";
          const candidates = prefix ? kandaSandhiCandidates[k.kandaNumber - 1].get(prefix) || [] : [];
          const best = candidates
            .slice()
            .sort((a, b) => {
              const p = MATCH_PRIORITY[a.matchType] - MATCH_PRIORITY[b.matchType];
              return p !== 0 ? p : b.teluguMeaning.length - a.teluguMeaning.length;
            })[0];

          if (best) {
            newlyRecoveredSandhi++;
            rec = {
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
              matchType: best.matchType,
              sourceCoordinate: best.sourceCoordinate,
              sourceSanskritCorrespondence: true,
              explanationEvidence: best.explanationEvidence,
              contextUsed: "Sandhi-aware Kanda-wide Sanskrit match",
              conversionStatus: `MATCHED_${best.matchType}`,
              reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
              authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
              partialCoverageNote: best.partialCoverageNote,
              provenance: {
                uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
                authoringMethod: "mission32_sandhi_aware_recovery",
                sourceDataset: best.provenanceDataset,
                humanVerified: false,
              },
            };
            authoring.records[item.recordId] = rec;
          }
        }

        if (rec) {
          const mt = rec.matchType as Mission28MatchType;
          byMatchType[mt]++;
          shardRecords.push({
            coordinate: rec.coordinate,
            shloka: rec.shloka,
            normalizedSanskrit: normalizeSanskritSandhiAware(rec.uploadedSanskrit || item.shlokaText),
            teluguTranslation: rec.teluguTranslation || null,
            teluguExplanation: rec.teluguExplanation || rec.teluguMeaning || null,
            provenance: rec.provenance?.sourceDataset || "te_shloka_authoring",
            authoringStatus: rec.authoringStatus || rec.reviewStatus || "MACHINE_ASSISTED_REVIEW_REQUIRED",
            matchType: rec.matchType || null,
            partialCoverageNote: rec.partialCoverageNote || null,
          });
        } else {
          byMatchType.PENDING++;
          authoringQueue.push({
            coordinate: item.recordId,
            kanda: item.kandaNumber,
            kandaName: item.kandaName,
            sarga: item.sargaNumber,
            shloka: item.shlokaNumber,
            uploadedSanskrit: item.shlokaText,
            englishExplanation: item.explanation || "",
            shlokaProfile: buildShlokaProfile(item.explanation || "", idx, items.length),
            queueStatus: "AWAITING_GENUINE_EN_TO_TE_CONVERSION",
            batchNumber: Math.floor(authoringQueue.length / 50) + 1,
          });
        }
      }

      if (shardRecords.length > 0) {
        fs.writeFileSync(
          path.join(SARGA_INDEX_DIR, `${k.kandaNumber}_${s.sargaNumber}.json`),
          JSON.stringify(shardRecords),
          "utf8"
        );
        sargaShardsWritten++;
      }
    }
  }

  authoring.schemaVersion = 5;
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
        schemaVersion: 2,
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

  const elapsedMs = Number((performance.now() - tStart).toFixed(2));
  return {
    newlyRecoveredSandhi,
    totalMatched: authoring.totalRecords,
    pendingQueued: authoringQueue.length,
    byMatchType,
    sargaShardsWritten,
    elapsedMs,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission32Intelligence(), null, 2));
}
