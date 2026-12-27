import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";
import { normalizeSanskritForCorrespondence } from "../lib/corpus/verified-telugu-lookup";

export type Mission28MatchType =
  | "EXACT"
  | "SEMANTIC"
  | "THEMATIC"
  | "STRONG_PARTIAL"
  | "PARTIAL"
  | "PENDING";

export interface Mission28AuthoringRecord {
  coordinate: string;
  kanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  canonicalSanskrit?: string;
  uploadedSanskrit: string;
  englishTranslation: string;
  englishExplanation: string;
  teluguTranslation: string | null;
  teluguExplanation: string | null;
  teluguMeaning: string | null;
  matchType: Mission28MatchType;
  sourceCoordinate: string | null;
  sourceSanskritCorrespondence: boolean;
  conversionStatus: string;
  reviewStatus: string;
  authoringStatus: string;
  partialCoverageNote: string | null;
  provenance: {
    canonicalSource?: string;
    uploadedSource: string;
    authoringMethod: string;
    sourceDataset?: string;
    humanVerified: boolean;
  };
  reviewNotes?: string;
}

interface CandidateMeaning {
  matchType: Exclude<Mission28MatchType, "PENDING">;
  teluguMeaning: string;
  sourceCoordinate: string;
  normalizedSanskrit: string;
  provenanceDataset: string;
  reviewStatus: string;
  humanVerified: boolean;
  partialCoverageNote: string | null;
}

const KANDA_SLUG_FILES = [
  "1_bala-kanda.json",
  "2_ayodhya-kanda.json",
  "3_aranya-kanda.json",
  "4_kishkindha-kanda.json",
  "5_sundara-kanda.json",
  "6_yuddha-kanda.json",
  "7_uttara-kanda.json",
];

const KANDA_SHORT_FILES = [
  "1_balakanda.json",
  "2_ayodhyakanda.json",
  "3_aranyakanda.json",
  "4_kishkindhakanda.json",
  "5_sundarakanda.json",
  "6_yudhhakanda.json",
  "7_uttarakanda.json",
];

// valmiki-telugu-semantic & valmiki-bilingual-semantic filenames for 6 & 7 use 6_yuddhakanda.json / 7_uttarakanda.json
const SEMANTIC_KANDA_FILES = [
  "1_balakanda.json",
  "2_ayodhyakanda.json",
  "3_aranyakanda.json",
  "4_kishkindhakanda.json",
  "5_sundarakanda.json",
  "6_yuddhakanda.json",
  "7_uttarakanda.json",
];

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");

function sanskritCorresponds(aNorm: string, bNorm: string): boolean {
  if (!aNorm || !bNorm) return false;
  if (aNorm === bNorm) return true;
  const minPrefix = 12;
  if (aNorm.length >= minPrefix && bNorm.includes(aNorm.slice(0, minPrefix))) return true;
  if (bNorm.length >= minPrefix && aNorm.includes(bNorm.slice(0, minPrefix))) return true;
  return false;
}

function loadAllLocalMeaningCandidates(): {
  byKandaSarga: Map<string, CandidateMeaning[]>;
  thematicByKandaSarga: Map<string, CandidateMeaning>;
} {
  const byKandaSarga = new Map<string, CandidateMeaning[]>();
  const thematicByKandaSarga = new Map<string, CandidateMeaning>();

  const pushCandidate = (kanda: number, sarga: number, c: CandidateMeaning) => {
    const key = `${kanda}.${sarga}`;
    const list = byKandaSarga.get(key) || [];
    list.push(c);
    byKandaSarga.set(key, list);
  };

  // 1. Approved & verified Telugu packs (EXACT)
  for (let ki = 0; ki < 7; ki++) {
    const kanda = ki + 1;
    const fSlug = KANDA_SLUG_FILES[ki];

    const pTrans = path.join(process.cwd(), "data", "shloka-translations", "te", fSlug);
    if (fs.existsSync(pTrans)) {
      const d = JSON.parse(fs.readFileSync(pTrans, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        if (r.status !== "approved" || !r.translation?.trim()) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3) continue;
        pushCandidate(kanda, parts[1], {
          matchType: "EXACT",
          teluguMeaning: (r.explanatoryMeaning?.trim() || r.translation.trim()),
          sourceCoordinate: coord,
          normalizedSanskrit: normalizeSanskritForCorrespondence(r.originalSanskrit || ""),
          provenanceDataset: "data/shloka-translations/te",
          reviewStatus: "VERIFIED",
          humanVerified: true,
          partialCoverageNote: null,
        });
      }
    }

    const pStory = path.join(process.cwd(), "data", "shloka-story-translations", "te", fSlug);
    if (fs.existsSync(pStory)) {
      const d = JSON.parse(fs.readFileSync(pStory, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        if (r.status !== "VERIFIED" || !r.translation?.trim()) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3) continue;
        pushCandidate(kanda, parts[1], {
          matchType: "EXACT",
          teluguMeaning: r.translation.trim(),
          sourceCoordinate: coord,
          normalizedSanskrit: normalizeSanskritForCorrespondence(r.originalSanskrit || ""),
          provenanceDataset: "data/shloka-story-translations/te",
          reviewStatus: "VERIFIED",
          humanVerified: true,
          partialCoverageNote: null,
        });
      }
    }
  }

  // 2. Dharma Samadhana te_authoring.json (EXACT for cited shlokaMeaning, THEMATIC for Sarga context)
  const teAuthPath = path.join(process.cwd(), "data", "translations", "te_authoring.json");
  if (fs.existsSync(teAuthPath)) {
    const teAuth = JSON.parse(fs.readFileSync(teAuthPath, "utf8")) as { incidents?: Record<string, any> };
    for (const inc of Object.values(teAuth.incidents || {})) {
      const shlokaTe = inc.shlokaMeaning?.te?.trim();
      const storyTe = inc.completeStory?.te?.trim();
      const sanskritNorm = normalizeSanskritForCorrespondence(inc.originalSanskritShloka || "");
      const refs: string[] = Array.isArray(inc.exactShlokaReferences) ? inc.exactShlokaReferences : [];

      for (const ref of refs) {
        const parts = ref.split(".").map(Number);
        if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) continue;
        if (shlokaTe) {
          pushCandidate(parts[0], parts[1], {
            matchType: "EXACT",
            teluguMeaning: shlokaTe,
            sourceCoordinate: ref,
            normalizedSanskrit: sanskritNorm,
            provenanceDataset: `data/translations/te_authoring.json#${inc.incidentId}`,
            reviewStatus: "VERIFIED",
            humanVerified: true,
            partialCoverageNote: null,
          });
        }
        if (storyTe && !thematicByKandaSarga.has(`${parts[0]}.${parts[1]}`)) {
          const firstTwoSentences = storyTe.split(/(?<=[.।])\s+/).slice(0, 2).join(" ").trim() || storyTe.slice(0, 260);
          thematicByKandaSarga.set(`${parts[0]}.${parts[1]}`, {
            matchType: "THEMATIC",
            teluguMeaning: firstTwoSentences,
            sourceCoordinate: ref,
            normalizedSanskrit: sanskritNorm,
            provenanceDataset: `data/translations/te_authoring.json#${inc.incidentId}`,
            reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
            humanVerified: false,
            partialCoverageNote: `Sarga-level thematic context from Dharma Samadhana incident ${inc.incidentId} (${ref}).`,
          });
        }
      }
    }
  }

  // 3. valmiki-telugu-semantic (EXACT_SEMANTIC, THEMATIC, PARTIAL)
  for (let ki = 0; ki < 7; ki++) {
    const kanda = ki + 1;
    const pSem = path.join(process.cwd(), "data", "valmiki-telugu-semantic", SEMANTIC_KANDA_FILES[ki]);
    if (fs.existsSync(pSem)) {
      const d = JSON.parse(fs.readFileSync(pSem, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        const te = (r.teluguSemanticMeaning || "").trim();
        if (!te) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3) continue;
        let matchType: CandidateMeaning["matchType"] | null = null;
        let note: string | null = null;
        if (r.outputType === "EXACT_SEMANTIC" && r.status === "HIGH_CONFIDENCE") {
          matchType = "EXACT";
        } else if (r.outputType === "EXACT_SEMANTIC") {
          matchType = "SEMANTIC";
        } else if (r.outputType === "THEMATIC") {
          matchType = "THEMATIC";
          note = "Thematic Telugu semantic reconstruction aligned to Sanskrit source.";
        } else if (r.outputType === "PARTIAL") {
          matchType = te.length >= 60 ? "STRONG_PARTIAL" : "PARTIAL";
          note = `Partial Telugu coverage (${r.outputType}); some lexical details remain unresolved.`;
        }
        if (!matchType) continue;
        pushCandidate(kanda, parts[1], {
          matchType,
          teluguMeaning: te,
          sourceCoordinate: coord,
          normalizedSanskrit: normalizeSanskritForCorrespondence(r.sourceSanskrit || ""),
          provenanceDataset: "data/valmiki-telugu-semantic",
          reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
          humanVerified: false,
          partialCoverageNote: note,
        });
      }
    }

    // 4. valmiki-bilingual-semantic (EXACT_SEMANTIC, THEMATIC, PARTIAL — excluding LEXICAL_FRAGMENT & INSUFFICIENT_EVIDENCE)
    const pBi = path.join(process.cwd(), "data", "valmiki-bilingual-semantic", SEMANTIC_KANDA_FILES[ki]);
    if (fs.existsSync(pBi)) {
      const d = JSON.parse(fs.readFileSync(pBi, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        const te = (r.teluguMeaning || "").trim();
        if (!te) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3) continue;
        let matchType: CandidateMeaning["matchType"] | null = null;
        let note: string | null = null;
        if (r.teluguOutputType === "EXACT_SEMANTIC" && r.teluguStatus === "HIGH_CONFIDENCE") {
          matchType = "EXACT";
        } else if (r.teluguOutputType === "EXACT_SEMANTIC") {
          matchType = "SEMANTIC";
        } else if (r.teluguOutputType === "THEMATIC") {
          matchType = "THEMATIC";
          note = "Thematic Telugu semantic reconstruction from bilingual semantic corpus.";
        } else if (r.teluguOutputType === "PARTIAL") {
          matchType = te.length >= 60 ? "STRONG_PARTIAL" : "PARTIAL";
          note = "Partial Telugu meaning extracted from bilingual semantic corpus.";
        }
        if (!matchType) continue;
        pushCandidate(kanda, parts[1], {
          matchType,
          teluguMeaning: te,
          sourceCoordinate: coord,
          normalizedSanskrit: normalizeSanskritForCorrespondence(r.sourceSanskrit || ""),
          provenanceDataset: "data/valmiki-bilingual-semantic",
          reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
          humanVerified: false,
          partialCoverageNote: note,
        });
      }
    }
  }

  return { byKandaSarga, thematicByKandaSarga };
}

const MATCH_PRIORITY: Record<Exclude<Mission28MatchType, "PENDING">, number> = {
  EXACT: 1,
  SEMANTIC: 2,
  THEMATIC: 3,
  STRONG_PARTIAL: 4,
  PARTIAL: 5,
};

export function runMission28Matching(): {
  total: number;
  byMatchType: Record<Mission28MatchType, number>;
  perKanda: Array<{
    kandaNumber: number;
    kandaName: string;
    total: number;
    EXACT: number;
    SEMANTIC: number;
    THEMATIC: number;
    STRONG_PARTIAL: number;
    PARTIAL: number;
    PENDING: number;
  }>;
} {
  const existing = fs.existsSync(AUTHORING_PATH)
    ? (JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
        schemaVersion?: number;
        language?: string;
        description?: string;
        records?: Record<string, any>;
      })
    : { schemaVersion: 1, language: "te", records: {} };

  const existingRecords = existing.records || {};
  const pilot118 = existingRecords["1.1.8"];

  const { byKandaSarga, thematicByKandaSarga } = loadAllLocalMeaningCandidates();
  const kandas = getUploadedKandaIndexes();

  const outRecords: Record<string, Mission28AuthoringRecord> = {};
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

  let total = 0;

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
      const ksKey = `${k.kandaNumber}.${s.sargaNumber}`;
      const sargaCandidates = byKandaSarga.get(ksKey) || [];
      const sargaThematic = thematicByKandaSarga.get(ksKey) || null;

      for (const item of items) {
        total++;
        kStats.total++;

        // Preserve 1.1.8 pilot verbatim
        if (item.recordId === "1.1.8" && pilot118) {
          outRecords["1.1.8"] = {
            ...pilot118,
            teluguMeaning: pilot118.teluguExplanation,
            matchType: "EXACT",
            sourceCoordinate: "1.1.8",
            sourceSanskritCorrespondence: true,
            conversionStatus: "CONVERTED_PILOT",
            reviewStatus: pilot118.authoringStatus || "MACHINE_ASSISTED_REVIEW_REQUIRED",
            partialCoverageNote: null,
          };
          byMatchType.EXACT++;
          kStats.EXACT++;
          continue;
        }

        const targetNorm = normalizeSanskritForCorrespondence(item.shlokaText);
        const matching = sargaCandidates
          .filter((c) => sanskritCorresponds(c.normalizedSanskrit, targetNorm))
          .sort((a, b) => MATCH_PRIORITY[a.matchType] - MATCH_PRIORITY[b.matchType]);

        const best = matching[0] || sargaThematic;
        if (best) {
          const isSanskritMatched = matching.length > 0;
          const mType = best.matchType;
          byMatchType[mType]++;
          kStats[mType]++;

          outRecords[item.recordId] = {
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
            matchType: mType,
            sourceCoordinate: best.sourceCoordinate,
            sourceSanskritCorrespondence: isSanskritMatched,
            conversionStatus: mType === "EXACT" ? "MATCHED_EXACT" : `MATCHED_${mType}`,
            reviewStatus: best.reviewStatus,
            authoringStatus: best.reviewStatus,
            partialCoverageNote: best.partialCoverageNote,
            provenance: {
              uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
              authoringMethod: "mission28_multi_tier_telugu_meaning",
              sourceDataset: best.provenanceDataset,
              humanVerified: best.humanVerified,
            },
          };
        } else {
          byMatchType.PENDING++;
          kStats.PENDING++;
          // Store only pending metadata or omit from authored map? Storing in pending queue / compact record keeps authoring clean;
          // we still track PENDING in summary & report, and store matched records + 1.1.8 in te_shloka_authoring.json
        }
      }
    }

    perKanda.push(kStats);
  }

  const outDataset = {
    schemaVersion: 2,
    language: "te",
    description:
      "Telugu Meaning / Explanation authoring dataset (Mission 26 pilot 1.1.8 + Mission 28 Exact/Semantic/Thematic/Strong Partial/Partial matches). Preserves matchType, sourceCoordinate, Sanskrit correspondence, provenance, and reviewStatus.",
    totalRecords: Object.keys(outRecords).length,
    summary: {
      totalUploadedRecords: total,
      byMatchType,
    },
    records: outRecords,
  };

  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(outDataset, null, 2) + "\n", "utf8");
  return { total, byMatchType, perKanda };
}

if (require.main === module) {
  const res = runMission28Matching();
  console.log(JSON.stringify(res, null, 2));
}
