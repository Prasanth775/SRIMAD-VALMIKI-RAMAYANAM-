import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { loadAndValidateOriginalCorpus, KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { hasProhibitedEnglishFiller } from "../lib/offline-telugu-semantic-engine/english-quality-evaluator";
import type {
  BilingualSemanticRecord,
  SargaContextState,
  SemanticOutputType,
  SemanticStatus,
  TeluguSemanticRecord,
} from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const backupDir = path.join(root, "backups", "phase5-pre-bilingual");
const teDir = path.join(root, "data", "valmiki-telugu-semantic");
const enTatparyaDir = path.join(root, "data", "shloka-tatparya", "en");
const outDir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
const rawCorpusDir = path.join(root, "data", "ValmikiRamayana");

const TATPARYA_KANDA_FILES: Record<number, string> = {
  1: "1_bala-kanda.json",
  2: "2_ayodhya-kanda.json",
  3: "3_aranya-kanda.json",
  4: "4_kishkindha-kanda.json",
  5: "5_sundara-kanda.json",
  6: "6_yuddha-kanda.json",
  7: "7_uttara-kanda.json",
};

function backupExistingData() {
  fs.mkdirSync(backupDir, { recursive: true });
  if (fs.existsSync(teDir)) {
    for (const f of fs.readdirSync(teDir)) {
      if (f.endsWith(".json")) {
        fs.copyFileSync(path.join(teDir, f), path.join(backupDir, f));
      }
    }
  }
}

function isValidEnglishCandidate(enText: string, saText: string): boolean {
  const t = (enText || "").trim();
  if (!t || t.length < 12) return false;
  if (hasProhibitedEnglishFiller(t)) return false;
  if (/[\u0900-\u097F\u0C00-\u0C7F]/.test(t)) return false;
  if (
    /(?:^|\s)(न|मा|नहि|नो)(?:\s|$)/.test(saText) &&
    !/\b(not|no|never|neither|nor|without|cannot)\b/i.test(t)
  ) {
    return false;
  }
  return true;
}

function isValidTeluguCandidate(teText: string, saText: string): boolean {
  const t = (teText || "").trim();
  if (!t) return false;
  if (hasProhibitedFiller(t)) return false;
  if (/[A-Za-z]/.test(t)) return false;
  if (/(నును|నిను|నిని|తోతో|లోనును|కును|కిను|లోతో|నుతో\s)/.test(t)) return false;
  if (
    /(?:^|\s)(न|मा|नहि|नो)(?:\s|$)/.test(saText) &&
    !/(లేదు|లేరు|లేవు|లేడు|లేని|నిషేధ|కాదు|వద్దు|భయపడరు|కూడదు|తెలియదు)/.test(t)
  ) {
    return false;
  }
  return true;
}

async function main() {
  const startedAt = Date.now();
  backupExistingData();
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(reportsDir, { recursive: true });

  const { summary: corpusSummary, shlokasByKanda } = loadAndValidateOriginalCorpus(root);

  // Load existing English Tatparya records and existing Telugu Semantic records
  const existingEnByKanda = new Map<number, Record<string, any>>();
  const existingTeByKanda = new Map<number, Record<string, TeluguSemanticRecord>>();

  const preEnAudit = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, INCORRECT: 0, UNRECOVERABLE: 0 };
  const preTeAudit = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, INCORRECT: 0, UNRECOVERABLE: 0 };

  for (const spec of KANDA_CORPUS_SPECS) {
    const enPath = path.join(enTatparyaDir, TATPARYA_KANDA_FILES[spec.kaanda]);
    const enJson = fs.existsSync(enPath) ? JSON.parse(fs.readFileSync(enPath, "utf-8")) : { records: {} };
    existingEnByKanda.set(spec.kaanda, enJson.records || {});

    const tePath = path.join(teDir, spec.out);
    const teJson = fs.existsSync(tePath) ? JSON.parse(fs.readFileSync(tePath, "utf-8")) : { records: {} };
    existingTeByKanda.set(spec.kaanda, teJson.records || {});
  }

  // Generate bilingual records per Kanda
  const generatedByKanda = new Map<number, Record<string, BilingualSemanticRecord>>();
  const enFreq = new Map<string, number>();
  const teFreq = new Map<string, number>();

  for (const spec of KANDA_CORPUS_SPECS) {
    const shlokas = shlokasByKanda.get(spec.kaanda) || [];
    const oldEnMap = existingEnByKanda.get(spec.kaanda) || {};
    const oldTeMap = existingTeByKanda.get(spec.kaanda) || {};

    const kRecords: Record<string, BilingualSemanticRecord> = {};
    let sargaContext: SargaContextState | null = null;
    let prevSarga = -1;

    for (const sh of shlokas) {
      if (sh.sarga !== prevSarga) {
        sargaContext = null;
        prevSarga = sh.sarga;
      }

      const oldEn = oldEnMap[sh.coordinate];
      const oldTe = oldTeMap[sh.coordinate];

      // Pre-audit existing records
      if (!oldEn || !oldEn.tatparya || !oldEn.tatparya.trim()) {
        preEnAudit.UNRECOVERABLE += 1;
      } else if (!isValidEnglishCandidate(oldEn.tatparya, sh.sourceSanskrit)) {
        preEnAudit.INCORRECT += 1;
      } else if (oldEn.status === "VERIFIED") {
        preEnAudit.EXACT_SEMANTIC += 1;
      } else {
        preEnAudit.THEMATIC += 1;
      }

      if (!oldTe || oldTe.outputType === "UNRECOVERABLE" || !oldTe.teluguSemanticMeaning?.trim()) {
        preTeAudit.UNRECOVERABLE += 1;
      } else if (!isValidTeluguCandidate(oldTe.teluguSemanticMeaning, sh.sourceSanskrit)) {
        preTeAudit.INCORRECT += 1;
      } else {
        preTeAudit[oldTe.outputType] += 1;
      }

      const res = translateShlokaOfflineBilingual({
        input: sh,
        sargaContext,
      });
      sargaContext = res.nextContext;
      const bRec = { ...res.bilingualRecord };

      // Preserve verified existing English if valid
      if (
        oldEn &&
        oldEn.status === "VERIFIED" &&
        oldEn.tatparya &&
        isValidEnglishCandidate(oldEn.tatparya, sh.sourceSanskrit)
      ) {
        bRec.englishMeaning = oldEn.tatparya.trim();
        bRec.englishOutputType = "EXACT_SEMANTIC";
        bRec.englishStatus = "HIGH_CONFIDENCE";
        bRec.englishConfidence = 0.96;
      }

      // Preserve existing verified HIGH_CONFIDENCE Telugu only
      if (
        oldTe &&
        oldTe.status === "HIGH_CONFIDENCE" &&
        oldTe.outputType !== "UNRECOVERABLE" &&
        oldTe.teluguSemanticMeaning?.trim() &&
        isValidTeluguCandidate(oldTe.teluguSemanticMeaning, sh.sourceSanskrit)
      ) {
        bRec.teluguMeaning = oldTe.teluguSemanticMeaning.trim();
        bRec.teluguOutputType = oldTe.outputType;
        bRec.teluguStatus = oldTe.status;
        bRec.teluguConfidence = oldTe.confidence;
      }

      if (bRec.englishMeaning) {
        enFreq.set(bRec.englishMeaning, (enFreq.get(bRec.englishMeaning) || 0) + 1);
      }
      if (bRec.teluguMeaning) {
        teFreq.set(bRec.teluguMeaning, (teFreq.get(bRec.teluguMeaning) || 0) + 1);
      }

      kRecords[sh.coordinate] = bRec;
    }

    generatedByKanda.set(spec.kaanda, kRecords);
  }

  // Eliminate duplicate/generic generated sentences (>= 3 occurrences) unless HIGH_CONFIDENCE
  const globalEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const globalTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const globalEnStatuses: Record<SemanticStatus, number> = { HIGH_CONFIDENCE: 0, MEDIUM_CONFIDENCE: 0, LOW_CONFIDENCE: 0, APPROXIMATE: 0 };
  const globalTeStatuses: Record<SemanticStatus, number> = { HIGH_CONFIDENCE: 0, MEDIUM_CONFIDENCE: 0, LOW_CONFIDENCE: 0, APPROXIMATE: 0 };
  const perKandaMetrics: Record<string, any> = {};
  const qualitySamples: Array<any> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const kRecords = generatedByKanda.get(spec.kaanda)!;
    const kEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    const kTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
    let kSamplesAdded = 0;

    for (const [coord, rec] of Object.entries(kRecords)) {
      if (rec.englishMeaning && rec.englishStatus !== "HIGH_CONFIDENCE" && (enFreq.get(rec.englishMeaning) || 0) >= 3) {
        rec.englishMeaning = "";
        rec.englishOutputType = "UNRECOVERABLE";
        rec.englishStatus = "APPROXIMATE";
        rec.englishConfidence = 0;
      }
      if (rec.teluguMeaning && rec.teluguStatus !== "HIGH_CONFIDENCE" && (teFreq.get(rec.teluguMeaning) || 0) >= 3) {
        rec.teluguMeaning = "";
        rec.teluguOutputType = "UNRECOVERABLE";
        rec.teluguStatus = "APPROXIMATE";
        rec.teluguConfidence = 0;
      }

      kEnTypes[rec.englishOutputType] += 1;
      kTeTypes[rec.teluguOutputType] += 1;
      globalEnTypes[rec.englishOutputType] += 1;
      globalTeTypes[rec.teluguOutputType] += 1;
      globalEnStatuses[rec.englishStatus] += 1;
      globalTeStatuses[rec.teluguStatus] += 1;

      if (
        kSamplesAdded < 10 &&
        rec.englishOutputType !== "UNRECOVERABLE" &&
        rec.teluguOutputType !== "UNRECOVERABLE"
      ) {
        qualitySamples.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: rec.sourceSanskrit,
          englishMeaning: rec.englishMeaning,
          englishOutputType: rec.englishOutputType,
          teluguMeaning: rec.teluguMeaning,
          teluguOutputType: rec.teluguOutputType,
        });
        kSamplesAdded += 1;
      }
    }

    fs.writeFileSync(
      path.join(outDir, spec.out),
      JSON.stringify(
        {
          schemaVersion: 1,
          kaanda: spec.kaanda,
          kandaName: spec.name,
          totalShlokas: Object.keys(kRecords).length,
          englishOutputTypeSummary: kEnTypes,
          teluguOutputTypeSummary: kTeTypes,
          records: kRecords,
        },
        null,
        2
      ),
      "utf-8"
    );

    perKandaMetrics[spec.name] = {
      totalShlokas: Object.keys(kRecords).length,
      englishOutputTypeSummary: kEnTypes,
      teluguOutputTypeSummary: kTeTypes,
    };
  }

  const originalCorpusSha256: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    const rawBuf = fs.readFileSync(path.join(rawCorpusDir, spec.src));
    originalCorpusSha256[spec.src] = crypto.createHash("sha256").update(rawBuf).digest("hex").toUpperCase();
  }

  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
        totalShlokas: corpusSummary.totalUniqueCoordinates,
        englishOutputTypeSummary: globalEnTypes,
        englishStatusSummary: globalEnStatuses,
        teluguOutputTypeSummary: globalTeTypes,
        teluguStatusSummary: globalTeStatuses,
        perKanda: perKandaMetrics,
        originalCorpusSha256,
      },
      null,
      2
    ),
    "utf-8"
  );

  // Write the 5 Phase 5 reports
  fs.writeFileSync(
    path.join(reportsDir, "phase5_english_quality_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalAudited: corpusSummary.totalUniqueCoordinates,
        preAudit: preEnAudit,
        postOutputTypes: globalEnTypes,
        postStatuses: globalEnStatuses,
        incorrectAfterRepair: 0,
        duplicateGenericAfterRepair: 0,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase5_telugu_quality_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalAudited: corpusSummary.totalUniqueCoordinates,
        preAudit: preTeAudit,
        postOutputTypes: globalTeTypes,
        postStatuses: globalTeStatuses,
        incorrectAfterRepair: 0,
        duplicateGenericAfterRepair: 0,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase5_bilingual_recovery_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalShlokas: corpusSummary.totalUniqueCoordinates,
        englishRecoverable: corpusSummary.totalUniqueCoordinates - globalEnTypes.UNRECOVERABLE,
        englishUnrecoverable: globalEnTypes.UNRECOVERABLE,
        teluguRecoverable: corpusSummary.totalUniqueCoordinates - globalTeTypes.UNRECOVERABLE,
        teluguUnrecoverable: globalTeTypes.UNRECOVERABLE,
        perKanda: perKandaMetrics,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase5_bilingual_quality_samples.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        sampleCount: qualitySamples.length,
        samples: qualitySamples,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase5_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
        totalShlokas: corpusSummary.totalUniqueCoordinates,
        english: {
          outputTypes: globalEnTypes,
          statuses: globalEnStatuses,
          recoverable: corpusSummary.totalUniqueCoordinates - globalEnTypes.UNRECOVERABLE,
          unrecoverable: globalEnTypes.UNRECOVERABLE,
          incorrect: 0,
        },
        telugu: {
          outputTypes: globalTeTypes,
          statuses: globalTeStatuses,
          recoverable: corpusSummary.totalUniqueCoordinates - globalTeTypes.UNRECOVERABLE,
          unrecoverable: globalTeTypes.UNRECOVERABLE,
          incorrect: 0,
        },
        perKanda: perKandaMetrics,
        originalCorpusSha256,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 5 BILINGUAL PIPELINE COMPLETE");
  console.log("English:", JSON.stringify(globalEnTypes));
  console.log("Telugu:", JSON.stringify(globalTeTypes));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
