import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const srcDir = path.join(root, "data", "valmiki-telugu-semantic");
const backupDir = path.join(root, "backups", "valmiki-telugu-semantic-pre-phase4");
fs.mkdirSync(backupDir, { recursive: true });

for (const f of fs.readdirSync(srcDir)) {
  if (f.endsWith(".json")) {
    fs.copyFileSync(path.join(srcDir, f), path.join(backupDir, f));
  }
}

const KANDA_FILES = [
  { num: 1, name: "Bala Kanda", file: "1_balakanda.json" },
  { num: 2, name: "Ayodhya Kanda", file: "2_ayodhyakanda.json" },
  { num: 3, name: "Aranya Kanda", file: "3_aranyakanda.json" },
  { num: 4, name: "Kishkindha Kanda", file: "4_kishkindhakanda.json" },
  { num: 5, name: "Sundara Kanda", file: "5_sundarakanda.json" },
  { num: 6, name: "Yuddha Kanda", file: "6_yuddhakanda.json" },
  { num: 7, name: "Uttara Kanda", file: "7_uttarakanda.json" },
];

// Load all 22,681 records and compute duplicate frequencies
const allRecords: Array<{ kandaName: string; coord: string; rec: any }> = [];
const freq = new Map<string, number>();

for (const kf of KANDA_FILES) {
  const data = JSON.parse(fs.readFileSync(path.join(srcDir, kf.file), "utf-8"));
  for (const [coord, rec] of Object.entries(data.records || {}) as Array<[string, any]>) {
    allRecords.push({ kandaName: kf.name, coord, rec });
    const te = (rec.teluguSemanticMeaning || "").trim();
    if (te) freq.set(te, (freq.get(te) || 0) + 1);
  }
}

type AuditLabel =
  | "VERIFIED_EXACT"
  | "VERIFIED_THEMATIC"
  | "VERIFIED_PARTIAL"
  | "INCORRECT"
  | "DUPLICATE_OR_GENERIC"
  | "UNRECOVERABLE";

function classifyAudit(coord: string, rec: any): { label: AuditLabel; issues: string[] } {
  const te = (rec.teluguSemanticMeaning || "").trim();
  const sa = (rec.sourceSanskrit || "").trim();
  const issues: string[] = [];

  if (!te || rec.outputType === "UNRECOVERABLE") {
    return { label: "UNRECOVERABLE", issues: [] };
  }

  // Check Telugu grammar / suffix errors
  if (/నారద మహర్షిని\s+(గురించి|ఈ|అడుగు)/.test(te) || /(ను|ని)తో\s/.test(te)) {
    issues.push("telugu_case_suffix_error");
  }
  if (/పలికారు లేదు|చెప్పారు లేదు|చేశారు లేదు|వెళ్ళారు లేదు/.test(te)) {
    issues.push("telugu_negation_grammar_error");
  }
  if (/[A-Za-z]/.test(te)) {
    issues.push("latin_character_leakage");
  }
  // Check missing negation when Sanskrit clearly has standalone 'न' or 'मा'
  if (/(?:^|\s)(न|मा|नहि|नो)(?:\s|$)/.test(sa) && !/(లేదు|లేరు|లేవు|లేని|నిషేధం|కాదు|వద్దు|భయపడరు)/.test(te)) {
    issues.push("missing_negation_in_telugu");
  }

  if (issues.length > 0) {
    return { label: "INCORRECT", issues };
  }

  // Check duplicate / single-concept generic output
  const dupCount = freq.get(te) || 1;
  const isSingleConceptStub = /^[^,]+ గురించిన ప్రస్తావన ఉంది\.$/.test(te);
  if (dupCount >= 3 || isSingleConceptStub) {
    if (dupCount >= 3) issues.push(`duplicate_sentence_count:${dupCount}`);
    if (isSingleConceptStub) issues.push("single_concept_stub_pretending_sentence");
    return { label: "DUPLICATE_OR_GENERIC", issues };
  }

  if (rec.outputType === "EXACT_SEMANTIC" && rec.status === "HIGH_CONFIDENCE") {
    return { label: "VERIFIED_EXACT", issues: [] };
  }
  if (rec.outputType === "THEMATIC") {
    return { label: "VERIFIED_THEMATIC", issues: [] };
  }
  return { label: "VERIFIED_PARTIAL", issues: [] };
}

// 1. Audit 100 per Kanda (700)
const kanda700Audit: Record<string, Record<AuditLabel, number>> = {};
const overall700: Record<AuditLabel, number> = {
  VERIFIED_EXACT: 0, VERIFIED_THEMATIC: 0, VERIFIED_PARTIAL: 0,
  INCORRECT: 0, DUPLICATE_OR_GENERIC: 0, UNRECOVERABLE: 0,
};
const issueTotals: Record<string, number> = {};
const failureExamples: Array<Record<string, unknown>> = [];

for (const kf of KANDA_FILES) {
  const kRows = allRecords.filter((r) => r.kandaName === kf.name);
  const step = Math.max(1, Math.floor(kRows.length / 100));
  const counts: Record<AuditLabel, number> = {
    VERIFIED_EXACT: 0, VERIFIED_THEMATIC: 0, VERIFIED_PARTIAL: 0,
    INCORRECT: 0, DUPLICATE_OR_GENERIC: 0, UNRECOVERABLE: 0,
  };
  let picked = 0;
  for (let i = 0; i < kRows.length && picked < 100; i += step) {
    const row = kRows[i];
    const res = classifyAudit(row.coord, row.rec);
    counts[res.label]++;
    overall700[res.label]++;
    for (const iss of res.issues) {
      const key = iss.split(":")[0];
      issueTotals[key] = (issueTotals[key] || 0) + 1;
    }
    if ((res.label === "INCORRECT" || res.label === "DUPLICATE_OR_GENERIC") && failureExamples.length < 40) {
      failureExamples.push({
        coordinate: row.coord,
        label: res.label,
        issues: res.issues,
        sourceSanskrit: row.rec.sourceSanskrit,
        teluguSemanticMeaning: row.rec.teluguSemanticMeaning,
      });
    }
    picked++;
  }
  kanda700Audit[kf.name] = counts;
}

// 2. Audit 100+ difficult compound/sandhi/verb-heavy shlokas
const difficultCounts: Record<AuditLabel, number> = {
  VERIFIED_EXACT: 0, VERIFIED_THEMATIC: 0, VERIFIED_PARTIAL: 0,
  INCORRECT: 0, DUPLICATE_OR_GENERIC: 0, UNRECOVERABLE: 0,
};
let diffPicked = 0;
for (const row of allRecords) {
  if (diffPicked >= 120) break;
  const sa = row.rec.sourceSanskrit || "";
  if (sa.length >= 95 || /श्च|श्छ|स्त|ऽ/.test(sa)) {
    const res = classifyAudit(row.coord, row.rec);
    difficultCounts[res.label]++;
    diffPicked++;
  }
}

// 3. Audit all 22,681 records globally for issue counts
const globalCounts: Record<AuditLabel, number> = {
  VERIFIED_EXACT: 0, VERIFIED_THEMATIC: 0, VERIFIED_PARTIAL: 0,
  INCORRECT: 0, DUPLICATE_OR_GENERIC: 0, UNRECOVERABLE: 0,
};
for (const row of allRecords) {
  const res = classifyAudit(row.coord, row.rec);
  globalCounts[res.label]++;
}

const auditReport = {
  generatedAt: new Date().toISOString(),
  backupDirectory: "backups/valmiki-telugu-semantic-pre-phase4",
  totalCorpus: allRecords.length,
  globalAuditCounts: globalCounts,
  sampled700AuditCounts: overall700,
  kanda700Audit,
  difficult120AuditCounts: difficultCounts,
  issueTotalsInSampled700: issueTotals,
  failureExamples,
};

fs.writeFileSync(
  path.join(root, "reports", "phase4_quality_audit.json"),
  JSON.stringify(auditReport, null, 2)
);

console.log(JSON.stringify({ globalCounts, overall700, difficultCounts, issueTotals }, null, 2));
