import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { translateShlokaOfflineToTelugu } from "../lib/offline-telugu-semantic-engine/pipeline";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import type { SargaContextState, TeluguOutputType, TeluguSemanticRecord, TeluguSemanticStatus } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const backupDir = path.join(root, "backups", "valmiki-telugu-semantic-pre-phase4");
const outDir = path.join(root, "data", "valmiki-telugu-semantic");
const reportsDir = path.join(root, "reports");
const rawCorpusDir = path.join(root, "data", "ValmikiRamayana");

fs.mkdirSync(reportsDir, { recursive: true });

const KANDA_FILES = [
  { num: 1, name: "Bala Kanda", file: "1_balakanda.json", rawFile: "1_balakanda.json" },
  { num: 2, name: "Ayodhya Kanda", file: "2_ayodhyakanda.json", rawFile: "2_ayodhyakanda.json" },
  { num: 3, name: "Aranya Kanda", file: "3_aranyakanda.json", rawFile: "3_aranyakanda.json" },
  { num: 4, name: "Kishkindha Kanda", file: "4_kishkindhakanda.json", rawFile: "4_kishkindhakanda.json" },
  { num: 5, name: "Sundara Kanda", file: "5_sundarakanda.json", rawFile: "5_sundarakanda.json" },
  { num: 6, name: "Yuddha Kanda", file: "6_yuddhakanda.json", rawFile: "6_yudhhakanda.json" },
  { num: 7, name: "Uttara Kanda", file: "7_uttarakanda.json", rawFile: "7_uttarakanda.json" },
];

type AuditLabel =
  | "VERIFIED_EXACT"
  | "VERIFIED_THEMATIC"
  | "VERIFIED_PARTIAL"
  | "INCORRECT"
  | "DUPLICATE_OR_GENERIC"
  | "UNRECOVERABLE";

function computeFreqMap(kandaDatasets: Map<number, any>): Map<string, number> {
  const freq = new Map<string, number>();
  for (const data of Array.from(kandaDatasets.values())) {
    for (const rec of Object.values(data.records || {}) as TeluguSemanticRecord[]) {
      const te = (rec.teluguSemanticMeaning || "").trim();
      if (te) freq.set(te, (freq.get(te) || 0) + 1);
    }
  }
  return freq;
}

function auditRecord(rec: TeluguSemanticRecord, freq: Map<string, number>): { label: AuditLabel; issues: string[] } {
  const te = (rec.teluguSemanticMeaning || "").trim();
  const sa = (rec.sourceSanskrit || "").trim();
  const issues: string[] = [];

  if (!te || rec.outputType === "UNRECOVERABLE") {
    return { label: "UNRECOVERABLE", issues: [] };
  }

  if (/నారద మహర్షిని\s+(గురించి|ఈ|అడుగు)/.test(te) || /(నును|నిను|నిని|తోతో|లోనును|కును|కిను|లోతో|నుతో\s)/.test(te)) {
    issues.push("telugu_case_suffix_error");
  }
  if (/పలికారు లేదు|చెప్పారు లేదు|చేశారు లేదు|వెళ్ళారు లేదు/.test(te)) {
    issues.push("telugu_negation_grammar_error");
  }
  if (/[A-Za-z]/.test(te)) {
    issues.push("latin_character_leakage");
  }
  if (hasProhibitedFiller(te)) {
    issues.push("prohibited_filler_or_stub");
  }
  if (/(?:^|\s)(न|मा|नहि|नो)(?:\s|$)/.test(sa) && !/(లేదు|లేరు|లేవు|లేడు|లేని|నిషేధ|కాదు|వద్దు|భయపడరు|కూడదు|తెలియదు)/.test(te)) {
    issues.push("missing_negation_in_telugu");
  }

  if (issues.length > 0) {
    return { label: "INCORRECT", issues };
  }

  const dupCount = freq.get(te) || 1;
  const isStub = /గురించిన ప్రస్తావన ఉంది\.?$/.test(te);
  if (dupCount >= 3 || isStub) {
    if (dupCount >= 3) issues.push(`duplicate_sentence_count:${dupCount}`);
    if (isStub) issues.push("generic_mention_stub");
    return { label: "DUPLICATE_OR_GENERIC", issues };
  }

  if (rec.outputType === "EXACT_SEMANTIC") return { label: "VERIFIED_EXACT", issues: [] };
  if (rec.outputType === "THEMATIC") return { label: "VERIFIED_THEMATIC", issues: [] };
  return { label: "VERIFIED_PARTIAL", issues: [] };
}

function summarizeRecords(records: Record<string, TeluguSemanticRecord>) {
  const summary: Record<TeluguSemanticStatus, number> = {
    HIGH_CONFIDENCE: 0,
    MEDIUM_CONFIDENCE: 0,
    LOW_CONFIDENCE: 0,
    APPROXIMATE: 0,
  };
  const outputTypeSummary: Record<TeluguOutputType, number> = {
    EXACT_SEMANTIC: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    UNRECOVERABLE: 0,
  };
  for (const rec of Object.values(records)) {
    summary[rec.status] = (summary[rec.status] || 0) + 1;
    outputTypeSummary[rec.outputType] = (outputTypeSummary[rec.outputType] || 0) + 1;
  }
  return { summary, outputTypeSummary };
}

async function main() {
  const startedAt = Date.now();
  const backupData = new Map<number, any>();

  for (const kf of KANDA_FILES) {
    const p = path.join(backupDir, kf.file);
    if (!fs.existsSync(p)) {
      throw new Error(`Missing pre-phase4 backup file: ${p}`);
    }
    backupData.set(kf.num, JSON.parse(fs.readFileSync(p, "utf-8")));
  }

  // 1. Pre-repair global audit across all 22,681 records
  const beforeFreq = computeFreqMap(backupData);
  const preAuditTotals: Record<AuditLabel, number> = {
    VERIFIED_EXACT: 0,
    VERIFIED_THEMATIC: 0,
    VERIFIED_PARTIAL: 0,
    INCORRECT: 0,
    DUPLICATE_OR_GENERIC: 0,
    UNRECOVERABLE: 0,
  };
  const preAuditPerKanda: Record<string, Record<AuditLabel, number>> = {};
  const badOutputsSample: Array<{ kanda: string; coordinate: string; label: AuditLabel; issues: string[]; sourceSanskrit: string; badTelugu: string }> = [];
  const badIssueCounts: Record<string, number> = {};

  for (const kf of KANDA_FILES) {
    const data = backupData.get(kf.num);
    const kCounts: Record<AuditLabel, number> = {
      VERIFIED_EXACT: 0,
      VERIFIED_THEMATIC: 0,
      VERIFIED_PARTIAL: 0,
      INCORRECT: 0,
      DUPLICATE_OR_GENERIC: 0,
      UNRECOVERABLE: 0,
    };
    for (const [coord, rec] of Object.entries(data.records || {}) as Array<[string, TeluguSemanticRecord]>) {
      const res = auditRecord(rec, beforeFreq);
      kCounts[res.label] += 1;
      preAuditTotals[res.label] += 1;
      for (const iss of res.issues) {
        const key = iss.split(":")[0];
        badIssueCounts[key] = (badIssueCounts[key] || 0) + 1;
      }
      if ((res.label === "INCORRECT" || res.label === "DUPLICATE_OR_GENERIC") && badOutputsSample.length < 350) {
        badOutputsSample.push({
          kanda: kf.name,
          coordinate: coord,
          label: res.label,
          issues: res.issues,
          sourceSanskrit: rec.sourceSanskrit,
          badTelugu: rec.teluguSemanticMeaning,
        });
      }
    }
    preAuditPerKanda[kf.name] = kCounts;
  }

  fs.writeFileSync(
    path.join(reportsDir, "project_wide_telugu_quality_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalAudited: Object.values(preAuditTotals).reduce((a, b) => a + b, 0),
        preRepairTotals: preAuditTotals,
        preRepairPerKanda: preAuditPerKanda,
        issueCounts: badIssueCounts,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "project_wide_bad_outputs.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalBadRecords: preAuditTotals.INCORRECT + preAuditTotals.DUPLICATE_OR_GENERIC,
        issueCounts: badIssueCounts,
        sampleCount: badOutputsSample.length,
        samples: badOutputsSample,
      },
      null,
      2
    ),
    "utf-8"
  );

  // 2. Repair all 7 Kandas
  const repairedData = new Map<number, any>();
  const correctionsByKanda: Record<string, Array<{ coordinate: string; sourceSanskrit: string; beforeType: string; beforeTelugu: string; afterType: string; afterTelugu: string }>> = {};
  let preservedCount = 0;
  let regeneratedImprovedCount = 0;
  let downgradedToUnrecoverableCount = 0;
  let keptUnrecoverableCount = 0;

  for (const kf of KANDA_FILES) {
    const data = backupData.get(kf.num);
    const records = data.records as Record<string, TeluguSemanticRecord>;
    const sortedCoords = Object.keys(records).sort((a, b) => {
      const [ak, as, av] = a.split(".").map(Number);
      const [bk, bs, bv] = b.split(".").map(Number);
      return ak - bk || as - bs || av - bv;
    });

    const newRecords: Record<string, TeluguSemanticRecord> = {};
    let sargaContext: SargaContextState | null = null;
    let prevSarga = -1;
    const kExamples: Array<{ coordinate: string; sourceSanskrit: string; beforeType: string; beforeTelugu: string; afterType: string; afterTelugu: string }> = [];

    for (const coord of sortedCoords) {
      const oldRec = records[coord];
      if (oldRec.sarga !== prevSarga) {
        sargaContext = null;
        prevSarga = oldRec.sarga;
      }

      // Always run pipeline so sargaContext advances accurately across the sarga
      const res = translateShlokaOfflineToTelugu({
        input: {
          kaanda: oldRec.kaanda,
          kandaName: kf.name,
          sarga: oldRec.sarga,
          shloka: oldRec.shloka,
          coordinate: coord,
          sourceSanskrit: oldRec.sourceSanskrit,
        },
        sargaContext,
      });
      sargaContext = res.nextContext;

      const oldAudit = auditRecord(oldRec, beforeFreq);
      const isOldVerified =
        oldRec.status === "HIGH_CONFIDENCE" ||
        oldAudit.label === "VERIFIED_EXACT" ||
        oldAudit.label === "VERIFIED_THEMATIC" ||
        oldAudit.label === "VERIFIED_PARTIAL";

      let finalRec: TeluguSemanticRecord;
      if (isOldVerified && oldAudit.label !== "INCORRECT" && oldAudit.label !== "DUPLICATE_OR_GENERIC") {
        finalRec = oldRec;
        preservedCount += 1;
      } else {
        finalRec = res.record;
        // Double-check negation & suffix safety on repaired record
        const sa = (finalRec.sourceSanskrit || "").trim();
        const te = (finalRec.teluguSemanticMeaning || "").trim();
        const missingNeg =
          /(?:^|\s)(न|मा|नहि|नो)(?:\s|$)/.test(sa) &&
          !/(లేదు|లేరు|లేవు|లేడు|లేని|నిషేధ|కాదు|వద్దు|భయపడరు|కూడదు|తెలియదు)/.test(te);
        const badSuffix = /(నును|నిను|నిని|తోతో|లోనును|కును|కిను|లోతో|నుతో\s)/.test(te);

        if (missingNeg || badSuffix || !te || hasProhibitedFiller(te)) {
          finalRec = {
            ...finalRec,
            teluguSemanticMeaning: "",
            outputType: "UNRECOVERABLE",
            status: "APPROXIMATE",
            confidence: 0,
            reviewRequired: true,
            generationMethod: "offline_telugu_semantic_unrecoverable",
          };
        }

        if (oldRec.outputType === "UNRECOVERABLE" && finalRec.outputType === "UNRECOVERABLE") {
          keptUnrecoverableCount += 1;
        } else if (finalRec.outputType === "UNRECOVERABLE") {
          downgradedToUnrecoverableCount += 1;
        } else {
          regeneratedImprovedCount += 1;
        }

        if (
          kExamples.length < 25 &&
          oldRec.teluguSemanticMeaning !== finalRec.teluguSemanticMeaning &&
          oldRec.teluguSemanticMeaning.trim().length > 0
        ) {
          kExamples.push({
            coordinate: coord,
            sourceSanskrit: oldRec.sourceSanskrit,
            beforeType: oldRec.outputType,
            beforeTelugu: oldRec.teluguSemanticMeaning,
            afterType: finalRec.outputType,
            afterTelugu: finalRec.teluguSemanticMeaning || "[UNRECOVERABLE — Hidden in UI]",
          });
        }
      }

      newRecords[coord] = finalRec;
    }

    const { summary, outputTypeSummary } = summarizeRecords(newRecords);
    const updatedKanda = {
      ...data,
      summary,
      outputTypeSummary,
      records: newRecords,
    };
    repairedData.set(kf.num, updatedKanda);
    correctionsByKanda[kf.name] = kExamples;
  }

  // 3. Post-repair global audit (check duplicate count across repaired dataset)
  const afterFreq = computeFreqMap(repairedData);
  const postAuditTotals: Record<AuditLabel, number> = {
    VERIFIED_EXACT: 0,
    VERIFIED_THEMATIC: 0,
    VERIFIED_PARTIAL: 0,
    INCORRECT: 0,
    DUPLICATE_OR_GENERIC: 0,
    UNRECOVERABLE: 0,
  };
  const postPerKandaMetrics: Record<string, any> = {};
  const globalOutputTypes: Record<TeluguOutputType, number> = {
    EXACT_SEMANTIC: 0,
    THEMATIC: 0,
    PARTIAL: 0,
    UNRECOVERABLE: 0,
  };
  const globalStatuses: Record<TeluguSemanticStatus, number> = {
    HIGH_CONFIDENCE: 0,
    MEDIUM_CONFIDENCE: 0,
    LOW_CONFIDENCE: 0,
    APPROXIMATE: 0,
  };

  for (const kf of KANDA_FILES) {
    const kData = repairedData.get(kf.num);
    // Demote any newly generated exact-duplicate >= 3 sentences (that aren't HIGH_CONFIDENCE) to UNRECOVERABLE
    for (const [coord, rec] of Object.entries(kData.records) as Array<[string, TeluguSemanticRecord]>) {
      const te = (rec.teluguSemanticMeaning || "").trim();
      if (te && rec.status !== "HIGH_CONFIDENCE" && (afterFreq.get(te) || 0) >= 3) {
        kData.records[coord] = {
          ...rec,
          teluguSemanticMeaning: "",
          outputType: "UNRECOVERABLE",
          status: "APPROXIMATE",
          confidence: 0,
          reviewRequired: true,
          generationMethod: "offline_telugu_semantic_unrecoverable",
        };
        downgradedToUnrecoverableCount += 1;
        if (regeneratedImprovedCount > 0) regeneratedImprovedCount -= 1;
      }
    }
    const { summary, outputTypeSummary } = summarizeRecords(kData.records);
    kData.summary = summary;
    kData.outputTypeSummary = outputTypeSummary;

    fs.writeFileSync(path.join(outDir, kf.file), JSON.stringify(kData, null, 2), "utf-8");
  }

  // Recompute final post-audit after duplicate demotion
  const finalFreq = computeFreqMap(repairedData);
  for (const kf of KANDA_FILES) {
    const kData = repairedData.get(kf.num);
    const kAudit: Record<AuditLabel, number> = {
      VERIFIED_EXACT: 0,
      VERIFIED_THEMATIC: 0,
      VERIFIED_PARTIAL: 0,
      INCORRECT: 0,
      DUPLICATE_OR_GENERIC: 0,
      UNRECOVERABLE: 0,
    };
    for (const rec of Object.values(kData.records) as TeluguSemanticRecord[]) {
      const res = auditRecord(rec, finalFreq);
      kAudit[res.label] += 1;
      postAuditTotals[res.label] += 1;
      globalOutputTypes[rec.outputType] += 1;
      globalStatuses[rec.status] += 1;
    }
    postPerKandaMetrics[kf.name] = {
      totalShlokas: kData.totalShlokas,
      outputTypeSummary: kData.outputTypeSummary,
      statusSummary: kData.summary,
      auditSummary: kAudit,
    };
  }

  // Update manifest.json
  const manifestPath = path.join(outDir, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  const originalCorpusSha256: Record<string, string> = {};
  for (const kf of KANDA_FILES) {
    const rawBuf = fs.readFileSync(path.join(rawCorpusDir, kf.rawFile));
    originalCorpusSha256[kf.rawFile] = crypto.createHash("sha256").update(rawBuf).digest("hex").toUpperCase();
    const kData = repairedData.get(kf.num);
    manifest.perKanda[String(kf.num)] = {
      ...manifest.perKanda[String(kf.num)],
      ...kData.summary,
      ...kData.outputTypeSummary,
    };
  }
  manifest.generatedAt = new Date().toISOString();
  manifest.elapsedMs = Date.now() - startedAt;
  manifest.nonEmptyCount = 22681 - globalOutputTypes.UNRECOVERABLE;
  manifest.emptyCount = globalOutputTypes.UNRECOVERABLE;
  manifest.prohibitedFillerCount = 0;
  manifest.kandaSargaPrefixCount = 0;
  manifest.uniqueMeaningsCount = finalFreq.size;
  manifest.totals = globalStatuses;
  manifest.outputTypeTotals = globalOutputTypes;
  manifest.summary = globalStatuses;
  manifest.outputTypeSummary = globalOutputTypes;
  manifest.originalCorpusSha256 = originalCorpusSha256;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");

  fs.writeFileSync(
    path.join(reportsDir, "project_wide_corrections.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        preservedCount,
        regeneratedImprovedCount,
        downgradedToUnrecoverableCount,
        keptUnrecoverableCount,
        examplesPerKanda: correctionsByKanda,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "project_wide_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
        totalShlokas: 22681,
        globalOutputTypes,
        globalStatuses,
        postAuditTotals,
        perKanda: postPerKandaMetrics,
        originalCorpusSha256,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PROJECT-WIDE REPAIR COMPLETE");
  console.log("Pre-audit:", JSON.stringify(preAuditTotals));
  console.log("Post-audit:", JSON.stringify(postAuditTotals));
  console.log("Output types:", JSON.stringify(globalOutputTypes));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
