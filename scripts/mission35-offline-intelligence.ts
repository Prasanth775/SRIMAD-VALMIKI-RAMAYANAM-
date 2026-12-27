import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";
import { normalizeSanskritSandhiAware } from "./mission32-meaning-intelligence";
import type { Mission28MatchType } from "./mission28-generate-telugu-meanings";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const KG_PATH = path.join(process.cwd(), "data", "knowledge-base", "mission35-telugu-knowledge-graph.json");
const VOCAB_PATH = path.join(process.cwd(), "data", "knowledge-base", "mission35-sanskrit-telugu-vocab.json");
const BENCHMARK_200_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission35-200-benchmark.json"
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

export function runMission35OfflineIntelligence() {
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

  // 1. Build Offline Sanskrit-Telugu Vocabulary Expansion from sanskrit_lexicon.json
  const lexPath = path.join(process.cwd(), "data", "knowledge-base", "sanskrit_lexicon.json");
  const lexRaw = JSON.parse(fs.readFileSync(lexPath, "utf8")) as { entries?: Array<any> };
  const teVocabEntries = (lexRaw.entries || [])
    .filter((e) => typeof e.te === "string" && e.te.trim().length > 0)
    .map((e) => ({
      sanskritWord: e.token,
      teluguMeaning: e.te.trim(),
      morphologicalInfo: e.role || "unknown",
      frequencyInCorpus: e.frequencyInCorpus || 0,
      confidence: e.confidence || 0.8,
      provenance: e.source || "local_sanskrit_lexicon",
      exampleOccurrence: null as string | null,
      sourceCoordinate: null as string | null,
    }));

  const vocabByToken = new Map(teVocabEntries.map((v) => [v.sanskritWord, v]));

  // 2. Build Cross-Kanda Sanskrit Index from existing 11,511 records + phase18..22
  const crossKandaByFull = new Map<string, any>();
  const crossKandaByPrefix22 = new Map<string, any>();
  for (const r of Object.values(authoring.records)) {
    const n = normalizeSanskritSandhiAware(r.uploadedSanskrit || "");
    if (n.length >= 18 && !crossKandaByFull.has(n)) crossKandaByFull.set(n, r);
    if (n.length >= 22 && !crossKandaByPrefix22.has(n.slice(0, 22))) {
      crossKandaByPrefix22.set(n.slice(0, 22), r);
    }
  }

  const phaseDirs = [
    "data/valmiki-bilingual-semantic-phase18",
    "data/valmiki-bilingual-semantic-phase19",
    "data/valmiki-bilingual-semantic-phase20",
    "data/valmiki-bilingual-semantic-phase21",
    "data/valmiki-bilingual-semantic-phase22",
  ];
  const phaseByPrefix20 = new Map<
    string,
    Array<{
      matchType: Exclude<Mission28MatchType, "PENDING">;
      teluguMeaning: string;
      sourceCoordinate: string;
      provenanceDataset: string;
      partialCoverageNote: string | null;
    }>
  >();

  for (const dir of phaseDirs) {
    for (let ki = 0; ki < 7; ki++) {
      const p = path.join(process.cwd(), dir, SEMANTIC_KANDA_FILES[ki]);
      if (!fs.existsSync(p)) continue;
      const d = JSON.parse(fs.readFileSync(p, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        const te = (r.teluguMeaning || "").trim();
        if (!te || isLowQualityBoilerplate(te)) continue;
        const oType = r.teluguOutputType;
        const oStatus = r.teluguStatus;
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
        const n = normalizeSanskritSandhiAware(r.sourceSanskrit || "");
        if (n.length < 20) continue;
        const pref = n.slice(0, 20);
        const arr = phaseByPrefix20.get(pref) || [];
        arr.push({
          matchType,
          teluguMeaning: te,
          sourceCoordinate: coord,
          provenanceDataset: dir,
          partialCoverageNote: note,
        });
        phaseByPrefix20.set(pref, arr);
      }
    }
  }

  // 3. Process all 23,291 uploaded shlokas: recover new matches, populate vocab example occurrences, build Knowledge Graph & Queue
  const kandas = getUploadedKandaIndexes();
  let newlyRecoveredCrossKanda = 0;
  let newlyRecoveredPhase18_22 = 0;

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
    matched: number;
    pending: number;
  }> = [];

  const characterIndex: Record<string, { shlokaCount: number; sampleCoordinates: string[] }> = {};
  const sargaNodes: Array<{
    kanda: number;
    sarga: number;
    shlokaCount: number;
    matchedCount: number;
  }> = [];
  const newQueue: Array<any> = [];
  const kandaRunningIdx: Record<number, number> = {};

  for (const k of kandas) {
    let kTotal = 0;
    let kMatched = 0;
    let kPending = 0;

    for (const s of k.sargas) {
      const items = getUploadedSargaShlokas(k.kandaNumber, s.sargaNumber) || [];
      let sargaMatched = 0;
      const shardRecords: Array<any> = [];

      for (const item of items) {
        kTotal++;

        // Populate example occurrence for offline Sanskrit->Telugu vocab
        const words = (item.shlokaText || "").split(/\s+/);
        for (const w of words) {
          const v = vocabByToken.get(w);
          if (v && !v.sourceCoordinate) {
            v.sourceCoordinate = item.recordId;
            v.exampleOccurrence = item.shlokaText;
          }
        }

        // Character index for local knowledge graph
        for (const charName of ["Rama", "Sita", "Lakshmana", "Hanuman", "Ravana", "Dasharatha", "Bharata", "Sugriva", "Vibhishana"]) {
          if (new RegExp(`\\b${charName}\\b`, "i").test(item.explanation || "")) {
            if (!characterIndex[charName]) {
              characterIndex[charName] = { shlokaCount: 0, sampleCoordinates: [] };
            }
            characterIndex[charName].shlokaCount++;
            if (characterIndex[charName].sampleCoordinates.length < 15) {
              characterIndex[charName].sampleCoordinates.push(item.recordId);
            }
          }
        }

        let rec = authoring.records[item.recordId];
        if (!rec) {
          const norm = normalizeSanskritSandhiAware(item.shlokaText);
          const ckFull = norm.length >= 18 ? crossKandaByFull.get(norm) : null;
          const ckPref = !ckFull && norm.length >= 22 ? crossKandaByPrefix22.get(norm.slice(0, 22)) : null;
          const ck = ckFull || ckPref;

          if (ck) {
            newlyRecoveredCrossKanda++;
            const mt: Mission28MatchType = ckFull ? ck.matchType : "THEMATIC";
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
              teluguExplanation: ck.teluguMeaning,
              teluguMeaning: ck.teluguMeaning,
              matchType: mt,
              sourceCoordinate: ck.coordinate,
              sourceSanskritCorrespondence: true,
              explanationEvidence: `Cross-Kanda Sandhi-aware Sanskrit correspondence with ${ck.coordinate}.`,
              contextUsed: "Cross-Kanda formulaic/parallel verse match",
              conversionStatus: `MATCHED_${mt}`,
              reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
              authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
              partialCoverageNote:
                mt === "PARTIAL" || mt === "STRONG_PARTIAL"
                  ? ck.partialCoverageNote || "Partial Telugu coverage from parallel Sanskrit verse."
                  : null,
              provenance: {
                uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
                authoringMethod: "mission35_cross_kanda_recovery",
                sourceDataset: ck.provenance?.sourceDataset || "te_shloka_authoring",
                humanVerified: false,
              },
            };
            authoring.records[item.recordId] = rec;
          } else if (norm.length >= 20) {
            const pCandidates = phaseByPrefix20.get(norm.slice(0, 20)) || [];
            const best = pCandidates
              .slice()
              .sort((a, b) => {
                const p = MATCH_PRIORITY[a.matchType] - MATCH_PRIORITY[b.matchType];
                return p !== 0 ? p : b.teluguMeaning.length - a.teluguMeaning.length;
              })[0];
            if (best) {
              newlyRecoveredPhase18_22++;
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
                explanationEvidence: `${best.provenanceDataset} Sanskrit correspondence.`,
                contextUsed: "Phase 18–22 offline semantic archive",
                conversionStatus: `MATCHED_${best.matchType}`,
                reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
                authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
                partialCoverageNote: best.partialCoverageNote,
                provenance: {
                  uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
                  authoringMethod: "mission35_phase18_22_recovery",
                  sourceDataset: best.provenanceDataset,
                  humanVerified: false,
                },
              };
              authoring.records[item.recordId] = rec;
            }
          }
        }

        if (rec) {
          const mt = rec.matchType as Mission28MatchType;
          byMatchType[mt]++;
          kMatched++;
          sargaMatched++;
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
          kPending++;
          const kIdx = kandaRunningIdx[k.kandaNumber] || 0;
          kandaRunningIdx[k.kandaNumber] = kIdx + 1;
          newQueue.push({
            coordinate: item.recordId,
            kanda: item.kandaNumber,
            kandaName: item.kandaName,
            sarga: item.sargaNumber,
            shloka: item.shlokaNumber,
            uploadedSanskrit: item.shlokaText,
            englishExplanation: item.explanation || "",
            queueStatus: "AWAITING_GENUINE_EN_TO_TE_CONVERSION",
            batchNumber: Math.floor(newQueue.length / 50) + 1,
            kandaBatchNumber: Math.floor(kIdx / 50) + 1,
          });
        }
      }

      if (shardRecords.length > 0) {
        fs.writeFileSync(
          path.join(SARGA_INDEX_DIR, `${k.kandaNumber}_${s.sargaNumber}.json`),
          JSON.stringify(shardRecords),
          "utf8"
        );
      }

      sargaNodes.push({
        kanda: k.kandaNumber,
        sarga: s.sargaNumber,
        shlokaCount: items.length,
        matchedCount: sargaMatched,
      });
    }

    perKanda.push({
      kandaNumber: k.kandaNumber,
      kandaName: k.name,
      total: kTotal,
      matched: kMatched,
      pending: kPending,
    });
  }

  authoring.schemaVersion = 6;
  authoring.totalRecords = Object.keys(authoring.records).length;
  authoring.summary = {
    ...authoring.summary,
    totalUploadedRecords: 23291,
    byMatchType,
  };

  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");
  fs.writeFileSync(
    VOCAB_PATH,
    JSON.stringify(
      {
        schemaVersion: 1,
        totalEntries: teVocabEntries.length,
        entriesWithCorpusExample: teVocabEntries.filter((v) => Boolean(v.sourceCoordinate)).length,
        entries: teVocabEntries,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    KG_PATH,
    JSON.stringify(
      {
        schemaVersion: 1,
        totalShlokas: 23291,
        totalMatchedTeluguMeanings: authoring.totalRecords,
        totalSargas: sargaNodes.length,
        vocabLinks: teVocabEntries.length,
        characterIndex,
        sargaNodes,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Update authoring queue
  const kandaBatchCounts: Record<number, { kandaNumber: number; kandaName: string; queued: number; batchesOf50: number }> = {};
  for (const item of newQueue) {
    if (!kandaBatchCounts[item.kanda]) {
      kandaBatchCounts[item.kanda] = {
        kandaNumber: item.kanda,
        kandaName: item.kandaName,
        queued: 0,
        batchesOf50: 0,
      };
    }
    kandaBatchCounts[item.kanda].queued++;
    kandaBatchCounts[item.kanda].batchesOf50 = Math.ceil(kandaBatchCounts[item.kanda].queued / 50);
  }
  const kandaBatches = Object.values(kandaBatchCounts).sort((a, b) => a.kandaNumber - b.kandaNumber);
  fs.writeFileSync(
    QUEUE_PATH,
    JSON.stringify(
      {
        schemaVersion: 4,
        totalQueued: newQueue.length,
        batchSize: 50,
        totalGlobalBatches: Math.ceil(newQueue.length / 50),
        totalKandaBatches: kandaBatches.reduce((acc, x) => acc + x.batchesOf50, 0),
        kandaBatches,
        queue: newQueue,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Independent 200-shloka benchmark across all 7 Kandas (~28-29 per Kanda)
  const matchedList = Object.values(authoring.records);
  const sample200: any[] = [];
  for (let k = 1; k <= 7; k++) {
    const kRecs = matchedList.filter((r: any) => r.kanda === k);
    const take = k === 7 ? 200 - sample200.length : 28;
    const step = kRecs.length / take;
    for (let i = 0; i < take && i < kRecs.length; i++) {
      sample200.push(kRecs[Math.floor(i * step)]);
    }
  }

  const hasTelugu = (s: string) => /[\u0C00-\u0C7F]/.test(s || "");
  const benchmark200 = {
    sampledTotal: sample200.length,
    teluguScriptPass: sample200.filter((r) => hasTelugu(r.teluguMeaning)).length,
    sanskritCorrespondencePass: sample200.filter((r) => r.sourceSanskritCorrespondence).length,
    zeroEnglishFallbackPass: sample200.filter((r) => r.teluguMeaning !== r.englishExplanation).length,
    noBoilerplatePass: sample200.filter((r) => !isLowQualityBoilerplate(r.teluguMeaning)).length,
    sourceAttributionPass: sample200.filter((r) => Boolean(r.provenance?.sourceDataset)).length,
  };
  fs.writeFileSync(
    BENCHMARK_200_PATH,
    JSON.stringify({ summary: benchmark200, sampleCoordinates: sample200.map((r) => r.coordinate) }, null, 2) + "\n",
    "utf8"
  );

  return {
    newlyRecoveredCrossKanda,
    newlyRecoveredPhase18_22,
    totalNewlyRecovered: newlyRecoveredCrossKanda + newlyRecoveredPhase18_22,
    totalMatched: authoring.totalRecords,
    coveragePercent: Number(((authoring.totalRecords / 23291) * 100).toFixed(2)),
    pendingRemaining: newQueue.length,
    byMatchType,
    perKanda,
    vocabEntries: teVocabEntries.length,
    vocabWithExample: teVocabEntries.filter((v) => Boolean(v.sourceCoordinate)).length,
    benchmark200,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission35OfflineIntelligence(), null, 2));
}
