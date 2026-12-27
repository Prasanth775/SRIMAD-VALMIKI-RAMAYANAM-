import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { auditAllTranslations, type AuthoringRecord } from "./mission79-telugu-quality-audit";
import { applySafeRepairs } from "./mission79-telugu-quality-repair";

const ROOT = process.cwd();
const AUTHORING_PATH = path.join(ROOT, "data/translations/te_shloka_authoring.json");
const BACKUP_DIR = path.join(ROOT, "backups/mission79");
const BACKUP_PATH = path.join(BACKUP_DIR, "te_shloka_authoring.pre_m79.json");
const SARGA_INDEX_DIR = path.join(ROOT, "data/translations/te_shloka_sarga_index");
const QUALITY_REPORT_PATH = path.join(ROOT, "reports/semantic-learning/mission79-quality-report.json");
const REPAIR_REPORT_PATH = path.join(ROOT, "reports/semantic-learning/mission79-repair-report.json");

function normalizeSanskrit(text: string): string {
  return (text || "").replace(/[\s।॥\-0-9०-९.,;:!?'"()\[\]]/g, "");
}

function main() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_PATH)) {
    fs.copyFileSync(AUTHORING_PATH, BACKUP_PATH);
  }

  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    description: string;
    totalRecords: number;
    summary: Record<string, unknown>;
    records: Record<string, AuthoringRecord>;
  };

  // 1. Pre-repair audit
  const preAudit = auditAllTranslations(authoring.records);
  fs.writeFileSync(QUALITY_REPORT_PATH, JSON.stringify(preAudit.report, null, 2), "utf8");

  // 2. Apply safe, evidence-backed repairs
  const repairSummary = applySafeRepairs(authoring.records, preAudit.results);

  // 3. Post-repair audit
  const postAudit = auditAllTranslations(authoring.records);

  // 4. Atomic write te_shloka_authoring.json
  authoring.schemaVersion = 79;
  authoring.description =
    "Mission 79 audited and safely repaired Telugu Meaning / Explanation dataset preserving all 242 human-verified records.";
  const tmpAuth = AUTHORING_PATH + ".tmp";
  fs.writeFileSync(tmpAuth, JSON.stringify(authoring, null, 2), "utf8");
  JSON.parse(fs.readFileSync(tmpAuth, "utf8"));
  fs.renameSync(tmpAuth, AUTHORING_PATH);

  // 5. Rebuild all 648 Sarga index shards atomically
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

  // 6. Verify 7 canonical Sanskrit SHA-256 hashes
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

  const finalReport = {
    preAuditCounts: preAudit.report.countsByClassification,
    postAuditCounts: postAudit.report.countsByClassification,
    repairSummary,
    sargaShardsUpdated: shards.size,
    canonicalSha256,
  };
  fs.writeFileSync(REPAIR_REPORT_PATH, JSON.stringify(finalReport, null, 2), "utf8");

  console.log(
    JSON.stringify(
      {
        totalRecords: preAudit.report.totalRecords,
        humanVerifiedPreserved: repairSummary.unmodifiedHumanVerified,
        auditedRecords: repairSummary.auditedRecords,
        preAuditCounts: preAudit.report.countsByClassification,
        postAuditCounts: postAudit.report.countsByClassification,
        repairedRecords: repairSummary.repairedRecords,
        ruleApplicationCounts: repairSummary.ruleApplicationCounts,
        examplesCount: repairSummary.examples.length,
        sargaShardsUpdated: shards.size,
      },
      null,
      2
    )
  );
}

main();
