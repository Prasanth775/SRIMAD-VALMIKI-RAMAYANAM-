import fs from "node:fs";
import path from "node:path";
import { getUploadedKandaIndexes, getUploadedSargaShlokas } from "../lib/corpus/uploaded-ramayana-dataset";
import { normalizeSanskritForCorrespondence } from "../lib/corpus/verified-telugu-lookup";
import type { Mission28MatchType } from "./mission28-generate-telugu-meanings";

export interface Mission30AuthoringRecord {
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
  explanationEvidence: string;
  contextUsed: string | null;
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
  explanationEvidence: string;
  contextUsed: string | null;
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

function isLowQualityBoilerplate(te: string): boolean {
  const clean = (te || "").trim();
  if (clean.length < 25) return true;
  if (/^రాజు,\s*ధర్మం\s*మరియు\s*శ్రీరాముని\s*ఉద్దేశించి\s*చెప్పారు\.?$/.test(clean)) return true;
  if (/^సర్గ\s*\d+\.\d+\s*సందర్భం:/.test(clean)) return true;
  return false;
}

function loadAllMission30Candidates(): {
  byKandaSarga: Map<string, CandidateMeaning[]>;
  rejectedGenericCount: number;
} {
  const byKandaSarga = new Map<string, CandidateMeaning[]>();
  let rejectedGenericCount = 0;

  const pushCandidate = (kanda: number, sarga: number, c: CandidateMeaning) => {
    if (isLowQualityBoilerplate(c.teluguMeaning)) {
      rejectedGenericCount++;
      return;
    }
    const key = `${kanda}.${sarga}`;
    const list = byKandaSarga.get(key) || [];
    list.push(c);
    byKandaSarga.set(key, list);
  };

  // 1. Approved & verified Telugu packs + Gold Benchmark (EXACT)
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
          teluguMeaning: r.explanatoryMeaning?.trim() || r.translation.trim(),
          sourceCoordinate: coord,
          normalizedSanskrit: normalizeSanskritForCorrespondence(r.originalSanskrit || ""),
          provenanceDataset: "data/shloka-translations/te",
          explanationEvidence: "Approved Telugu translation pack with exact Sanskrit correspondence.",
          contextUsed: null,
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
          explanationEvidence: "Verified Telugu story-translation record with Sanskrit correspondence.",
          contextUsed: null,
          reviewStatus: "VERIFIED",
          humanVerified: true,
          partialCoverageNote: null,
        });
      }
    }
  }

  // Gold benchmark 7 kandas (EXACT)
  const goldPath = path.join(process.cwd(), "data", "expert-reviews", "gold_benchmark_7kandas.json");
  if (fs.existsSync(goldPath)) {
    const gold = JSON.parse(fs.readFileSync(goldPath, "utf8")) as { entries?: Array<any> };
    for (const g of gold.entries || []) {
      const te = (g.goldTe || "").trim();
      if (!te || !g.coordinate) continue;
      const parts = String(g.coordinate).split(".").map(Number);
      if (parts.length !== 3) continue;
      pushCandidate(parts[0], parts[1], {
        matchType: "EXACT",
        teluguMeaning: te,
        sourceCoordinate: g.coordinate,
        normalizedSanskrit: normalizeSanskritForCorrespondence(g.sourceSanskrit || ""),
        provenanceDataset: "data/expert-reviews/gold_benchmark_7kandas.json",
        explanationEvidence: "Gold benchmark Telugu reference with exact Sanskrit correspondence.",
        contextUsed: null,
        reviewStatus: "VERIFIED",
        humanVerified: true,
        partialCoverageNote: null,
      });
    }
  }

  // 2. Dharma Samadhana te_authoring.json (EXACT for cited shlokaMeaning only — NO generic Sarga-wide reuse!)
  const teAuthPath = path.join(process.cwd(), "data", "translations", "te_authoring.json");
  if (fs.existsSync(teAuthPath)) {
    const teAuth = JSON.parse(fs.readFileSync(teAuthPath, "utf8")) as { incidents?: Record<string, any> };
    for (const inc of Object.values(teAuth.incidents || {})) {
      const shlokaTe = inc.shlokaMeaning?.te?.trim();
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
            explanationEvidence: `Dharma Samadhana incident ${inc.incidentId} verified shlokaMeaning.`,
            contextUsed: inc.incidentTitle?.te || null,
            reviewStatus: "VERIFIED",
            humanVerified: true,
            partialCoverageNote: null,
          });
        }
      }
    }
  }

  // 3. Semantic corpora: valmiki-telugu-semantic, valmiki-bilingual-semantic-final, valmiki-bilingual-semantic-master, valmiki-bilingual-semantic
  const semanticDirs: Array<{ dir: string; field: "teluguSemanticMeaning" | "teluguMeaning"; typeField: "outputType" | "teluguOutputType"; statusField: "status" | "teluguStatus" }> = [
    { dir: "data/valmiki-telugu-semantic", field: "teluguSemanticMeaning", typeField: "outputType", statusField: "status" },
    { dir: "data/valmiki-bilingual-semantic-final", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
    { dir: "data/valmiki-bilingual-semantic-master", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
    { dir: "data/valmiki-bilingual-semantic", field: "teluguMeaning", typeField: "teluguOutputType", statusField: "teluguStatus" },
  ];

  for (const src of semanticDirs) {
    for (let ki = 0; ki < 7; ki++) {
      const kanda = ki + 1;
      const pFile = path.join(process.cwd(), src.dir, SEMANTIC_KANDA_FILES[ki]);
      if (!fs.existsSync(pFile)) continue;
      const d = JSON.parse(fs.readFileSync(pFile, "utf8")) as { records?: Record<string, any> };
      for (const [coord, r] of Object.entries(d.records || {})) {
        const te = (r[src.field] || "").trim();
        if (!te) continue;
        const parts = coord.split(".").map(Number);
        if (parts.length !== 3) continue;
        const oType = r[src.typeField];
        const oStatus = r[src.statusField];

        let matchType: CandidateMeaning["matchType"] | null = null;
        let note: string | null = null;
        if (oType === "EXACT_SEMANTIC" && oStatus === "HIGH_CONFIDENCE") {
          matchType = "EXACT";
        } else if (oType === "EXACT_SEMANTIC") {
          matchType = "SEMANTIC";
        } else if (oType === "THEMATIC") {
          matchType = "THEMATIC";
          note = null;
        } else if (oType === "PARTIAL") {
          matchType = te.length >= 60 ? "STRONG_PARTIAL" : "PARTIAL";
          note = `Partial Telugu coverage (${oType}); some lexical details remain unresolved.`;
        }
        if (!matchType) continue;

        pushCandidate(kanda, parts[1], {
          matchType,
          teluguMeaning: te,
          sourceCoordinate: coord,
          normalizedSanskrit: normalizeSanskritForCorrespondence(r.sourceSanskrit || ""),
          provenanceDataset: src.dir,
          explanationEvidence: `${src.dir} (${oType}/${oStatus}) matched by Sanskrit text correspondence.`,
          contextUsed: r.usedSargaContext ? "Sarga-level contextual continuity" : null,
          reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
          humanVerified: false,
          partialCoverageNote: note,
        });
      }
    }
  }

  return { byKandaSarga, rejectedGenericCount };
}

const MATCH_PRIORITY: Record<Exclude<Mission28MatchType, "PENDING">, number> = {
  EXACT: 1,
  SEMANTIC: 2,
  THEMATIC: 3,
  STRONG_PARTIAL: 4,
  PARTIAL: 5,
};

export function runMission30Enrichment(): {
  total: number;
  byMatchType: Record<Mission28MatchType, number>;
  rejectedGenericCount: number;
  repeatedExplanationsOver3x: number;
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
    ? (JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as { records?: Record<string, any> })
    : { records: {} };
  const pilot118 = existing.records?.["1.1.8"];

  const { byKandaSarga, rejectedGenericCount } = loadAllMission30Candidates();
  const kandas = getUploadedKandaIndexes();

  const outRecords: Record<string, Mission30AuthoringRecord> = {};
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

      for (const item of items) {
        total++;
        kStats.total++;

        if (item.recordId === "1.1.8" && pilot118) {
          outRecords["1.1.8"] = {
            ...pilot118,
            teluguMeaning: pilot118.teluguExplanation,
            matchType: "EXACT",
            sourceCoordinate: "1.1.8",
            sourceSanskritCorrespondence: true,
            explanationEvidence: "Pilot Telugu authoring record for Bala Kanda 1.1.8.",
            contextUsed: null,
            conversionStatus: "CONVERTED_PILOT",
            reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
            authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
            partialCoverageNote: null,
          };
          byMatchType.EXACT++;
          kStats.EXACT++;
          continue;
        }

        const targetNorm = normalizeSanskritForCorrespondence(item.shlokaText);
        const matching = sargaCandidates
          .filter((c) => sanskritCorresponds(c.normalizedSanskrit, targetNorm))
          .sort((a, b) => {
            const pDiff = MATCH_PRIORITY[a.matchType] - MATCH_PRIORITY[b.matchType];
            if (pDiff !== 0) return pDiff;
            // Prefer longer, richer Telugu explanation within same tier
            return b.teluguMeaning.length - a.teluguMeaning.length;
          });

        const best = matching[0];
        if (best) {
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
            sourceSanskritCorrespondence: true,
            explanationEvidence: best.explanationEvidence,
            contextUsed: best.contextUsed,
            conversionStatus: mType === "EXACT" ? "MATCHED_EXACT" : `MATCHED_${mType}`,
            reviewStatus: best.reviewStatus,
            authoringStatus: best.reviewStatus,
            partialCoverageNote: best.partialCoverageNote,
            provenance: {
              uploadedSource: `data/translations/Valmiki_Ramayan_Dataset-main/data/sargas/${k.dirName}/sarga_${String(s.sargaNumber).padStart(3, "0")}.json#${item.recordId}`,
              authoringMethod: "mission30_deep_thematic_enrichment",
              sourceDataset: best.provenanceDataset,
              humanVerified: best.humanVerified,
            },
          };
        } else {
          byMatchType.PENDING++;
          kStats.PENDING++;
        }
      }
    }
    perKanda.push(kStats);
  }

  // Check repeated explanations > 3x
  const freq = new Map<string, number>();
  for (const r of Object.values(outRecords)) {
    const txt = (r.teluguMeaning || "").trim();
    freq.set(txt, (freq.get(txt) || 0) + 1);
  }
  const repeatedExplanationsOver3x = Array.from(freq.values()).filter((c) => c > 3).length;

  const outDataset = {
    schemaVersion: 3,
    language: "te",
    description:
      "Mission 30 Telugu Meaning / Explanation dataset with Sanskrit-correspondence verification, generic Sarga-summary rejection, explanationEvidence, contextUsed, and provenance.",
    totalRecords: Object.keys(outRecords).length,
    summary: {
      totalUploadedRecords: total,
      byMatchType,
      rejectedGenericCount,
      repeatedExplanationsOver3x,
    },
    records: outRecords,
  };

  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(outDataset, null, 2) + "\n", "utf8");
  return { total, byMatchType, rejectedGenericCount, repeatedExplanationsOver3x, perKanda };
}

if (require.main === module) {
  const res = runMission30Enrichment();
  console.log(JSON.stringify(res, null, 2));
}
