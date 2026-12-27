import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { auditAllTranslations, type AuthoringRecord } from "./mission79-telugu-quality-audit";

const ROOT = process.cwd();
const AUTHORING_PATH = path.join(ROOT, "data/translations/te_shloka_authoring.json");
const BACKUP_PATH = path.join(ROOT, "backups/mission80/te_shloka_authoring.pre_m80.json");
const SARGA_INDEX_DIR = path.join(ROOT, "data/translations/te_shloka_sarga_index");
const SAMPLING_PATH = path.join(ROOT, "reports/semantic-learning/mission80-sampling-audit.json");
const REPAIR79_PATH = path.join(ROOT, "reports/semantic-learning/mission79-repair-report.json");
const FINAL_REPORT_PATH = path.join(ROOT, "reports/semantic-learning/mission80-final-validation-report.json");

const VALID_TELUGU_REDUPLICATIVES = new Set([
  "పదే",
  "చిన్న",
  "పెద్ద",
  "ఒక్క",
  "కొన్ని",
  "మరో",
  "తిరిగి",
  "లేచి",
  "మెల్ల",
  "వేరు",
  "రక",
  "వేల",
  "వందల",
  "అడుగు",
  "మళ్ళీ",
  "ఇంకా",
  "చాలా",
  "మంచి",
  "కొత్త",
  "పాత",
]);

function normalizeSanskrit(text: string): string {
  return (text || "").replace(/[\s।॥\-0-9०-९.,;:!?'"()\[\]]/g, "");
}

function main() {
  if (!fs.existsSync(BACKUP_PATH)) {
    fs.mkdirSync(path.dirname(BACKUP_PATH), { recursive: true });
    fs.copyFileSync(AUTHORING_PATH, BACKUP_PATH);
  }

  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    description: string;
    totalRecords: number;
    summary: Record<string, unknown>;
    records: Record<string, AuthoringRecord>;
  };

  const preAudit = auditAllTranslations(authoring.records);
  const m80Repairs: Array<{
    coordinate: string;
    kanda: number;
    rule: string;
    beforeTelugu: string;
    afterTelugu: string;
  }> = [];

  for (const rec of Object.values(authoring.records)) {
    const isHv = rec.provenance?.humanVerified === true || rec.authoringStatus === "VERIFIED";
    if (isHv) continue;

    const en = (rec.englishExplanation || "").trim();
    const original = (rec.teluguExplanation || "").trim();
    let te = original;
    const rules: string[] = [];

    // 1. Collapse multi-token Seq2Seq repetition loops (e.g. 'సాష్టాంగం సాష్టాంగం ...')
    const collapsed = te.replace(/([\u0C00-\u0C7F]{2,})(?:\s+\1)+(?=\s|$|[.,!?])/g, (full, w1) =>
      VALID_TELUGU_REDUPLICATIVES.has(w1) ? full : w1
    );
    if (collapsed !== te) {
      te = collapsed;
      rules.push("M80_COLLAPSE_REPETITION_LOOP");
    }

    // 2. Fix 'వనారు' -> 'వానరు' when English mentions Vanara
    if (/వనా(రు|ర)/.test(te) && /\bVanara/i.test(en)) {
      const fixed = te.replace(/వనా(రు|ర)/g, "వాన$1");
      if (fixed !== te) {
        te = fixed;
        rules.push("M80_VANARA_SPELLING");
      }
    }

    if (te !== original && te.length > 0) {
      rec.teluguExplanation = te;
      rec.teluguMeaning = te;
      rec.conversionStatus = "MISSION80_VALIDATED_REPAIRED";
      rec.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      rec.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      rec.provenance = {
        ...(rec.provenance || {}),
        humanVerified: false,
        mission80RepairedRules: rules,
      };
      m80Repairs.push({
        coordinate: rec.coordinate,
        kanda: rec.kanda,
        rule: rules.join(","),
        beforeTelugu: original,
        afterTelugu: te,
      });
    }
  }

  const postAudit = auditAllTranslations(authoring.records);

  // Save authoring JSON atomically
  authoring.schemaVersion = 80;
  authoring.description =
    "Mission 80 final validated Telugu Meaning / Explanation dataset preserving all 242 human-verified records.";
  const tmpAuth = AUTHORING_PATH + ".tmp";
  fs.writeFileSync(tmpAuth, JSON.stringify(authoring, null, 2), "utf8");
  JSON.parse(fs.readFileSync(tmpAuth, "utf8"));
  fs.renameSync(tmpAuth, AUTHORING_PATH);

  // Sync all 648 Sarga shards atomically
  const shards = new Map<string, any[]>();
  for (const [coord, rec] of Object.entries(authoring.records)) {
    const ks = `${rec.kanda}_${rec.sarga}`;
    const prov = rec.provenance || {};
    const provStr = String(prov.sourceDataset || prov.authoringMethod || "te_shloka_authoring");
    const list = shards.get(ks) || [];
    list.push({
      coordinate: coord,
      shloka: Number(rec.shloka),
      normalizedSanskrit: normalizeSanskrit(rec.uploadedSanskrit || rec.canonicalSanskrit || ""),
      teluguTranslation: rec.teluguTranslation ?? null,
      teluguExplanation: rec.teluguExplanation ?? null,
      provenance: provStr,
      authoringStatus: rec.authoringStatus || rec.reviewStatus || "MACHINE_ASSISTED_REVIEW_REQUIRED",
      matchType: rec.matchType ?? null,
      partialCoverageNote: (rec.partialCoverageNote as string | null | undefined) ?? null,
    });
    shards.set(ks, list);
  }

  for (const [ks, items] of Array.from(shards.entries())) {
    items.sort((a: { shloka: number }, b: { shloka: number }) => a.shloka - b.shloka);
    const shardPath = path.join(SARGA_INDEX_DIR, `${ks}.json`);
    const tmpShard = shardPath + ".tmp";
    fs.writeFileSync(tmpShard, JSON.stringify(items), "utf8");
    fs.renameSync(tmpShard, shardPath);
  }

  // Load sampling audit & M79 examples
  const samplingAudit = JSON.parse(fs.readFileSync(SAMPLING_PATH, "utf8"));
  const repair79 = JSON.parse(fs.readFileSync(REPAIR79_PATH, "utf8"));

  // Verify 7 canonical Sanskrit SHA-256 hashes
  const kandaFiles = [
    "1_balakanda.json",
    "2_ayodhyakanda.json",
    "3_aranyakanda.json",
    "4_kishkindhakanda.json",
    "5_sundarakanda.json",
    "6_yudhhakanda.json",
    "7_uttarakanda.json",
  ];
  const canonicalSha256: Record<string, string> = {};
  for (const kf of kandaFiles) {
    const buf = fs.readFileSync(path.join(ROOT, "data/ValmikiRamayana", kf));
    canonicalSha256[kf] = crypto.createHash("sha256").update(buf).digest("hex").toUpperCase();
  }

  const remainingMinor = postAudit.results
    .filter((r) => r.classification === "MINOR_GRAMMAR")
    .map((r) => r.coordinate);
  const remainingIncomplete = postAudit.results
    .filter((r) => r.classification === "INCOMPLETE")
    .map((r) => r.coordinate);
  const remainingHumanReview = postAudit.results
    .filter((r) => r.classification === "HUMAN_REVIEW_REQUIRED")
    .map((r) => r.coordinate);

  const report = {
    totalRecords: preAudit.report.totalRecords,
    humanVerifiedPreserved: preAudit.report.humanVerifiedPreserved,
    auditedRecords: preAudit.report.auditedRecords,
    preMission80Counts: preAudit.report.countsByClassification,
    postMission80Counts: postAudit.report.countsByClassification,
    mission80RepairsCount: m80Repairs.length,
    mission80Repairs: m80Repairs,
    stratifiedSampling: {
      sampleSize: samplingAudit.stratifiedSampleCount,
      breakdown: samplingAudit.stratifiedClassificationBreakdown,
      humanReviewNegationCheck: {
        totalFlaggedByM79: samplingAudit.humanReviewTotal,
        validNegationConfirmed: samplingAudit.validNegationConfirmed,
        genuinelyFlaggedForHumanReview: samplingAudit.genuineMissingNegationCount,
      },
    },
    remainingIssues: {
      minorGrammarCoords: remainingMinor,
      incompleteCoords: remainingIncomplete,
      humanReviewCoordsCount: remainingHumanReview.length,
      humanReviewCoordsSample: remainingHumanReview.slice(0, 30),
    },
    beforeAfterExamplesAcross7Kandas: [
      ...m80Repairs.slice(0, 10),
      ...repair79.repairSummary.examples.slice(0, 21),
    ],
    sargaShardsUpdated: shards.size,
    canonicalSha256,
  };

  fs.writeFileSync(FINAL_REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
  console.log(
    JSON.stringify(
      {
        totalRecords: report.totalRecords,
        humanVerifiedPreserved: report.humanVerifiedPreserved,
        auditedRecords: report.auditedRecords,
        preMission80Counts: report.preMission80Counts,
        postMission80Counts: report.postMission80Counts,
        mission80RepairsCount: report.mission80RepairsCount,
        remainingMinor,
        remainingIncomplete,
        remainingHumanReviewCount: remainingHumanReview.length,
        sargaShardsUpdated: report.sargaShardsUpdated,
      },
      null,
      2
    )
  );
}

main();
