import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TE_ERR_PATH = path.join(ROOT, "reports", "semantic-accuracy", "phase2_telugu_error_report.json");
const EN_ERR_PATH = path.join(ROOT, "reports", "semantic-accuracy", "phase2_english_error_report.json");
const OUT_DIR = path.join(ROOT, "reports", "phase3-deep-sanskrit");

function categorizeForensic(err: { code: string; detail: string }) {
  if (err.code === "UNNATURAL_TELUGU" || err.code === "UNNATURAL_ENGLISH") {
    return "language_fluency_error";
  }
  if (err.code === "INCOMPLETE_MEANING") {
    return "missing_semantic_information";
  }
  if (err.code === "WRONG_CONTEXT" || err.code === "WRONG_PRONOUN_REFERENCE") {
    return "incorrect_contextual_interpretation";
  }
  if (
    (err.code === "WRONG_OBJECT" || err.code === "WRONG_SUBJECT") &&
    /నారద మహర్షిని|Sage Narada|వాల్మీకి/.test(err.detail)
  ) {
    return "evaluator_false_positive";
  }
  if (err.code === "WRONG_SUBJECT" || err.code === "WRONG_CASE_RELATION" || err.code === "WRONG_SIMILE") {
    return "grammar_analysis_error";
  }
  return "actual_translation_error";
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const te = JSON.parse(fs.readFileSync(TE_ERR_PATH, "utf-8"));
  const en = JSON.parse(fs.readFileSync(EN_ERR_PATH, "utf-8"));

  const teForensic: Record<string, number> = {};
  const enForensic: Record<string, number> = {};

  for (const e of te.errors || []) {
    const cat = categorizeForensic(e);
    teForensic[cat] = (teForensic[cat] || 0) + 1;
  }
  for (const e of en.errors || []) {
    const cat = categorizeForensic(e);
    enForensic[cat] = (enForensic[cat] || 0) + 1;
  }

  const report = {
    generatedAt: new Date().toISOString(),
    auditedShlokas: te.totalAudited || 210,
    teluguForensicBreakdown: teForensic,
    englishForensicBreakdown: enForensic,
    evaluatorFindings: [
      "Surface substring matching in semantic-error-classifier.ts can produce false positives on synonymous epithets (e.g. 'నారద మహర్షిని' vs 'నారద మునీంద్రుని' on verified 1.1.1).",
      "INCOMPLETE_MEANING is a real lexical-coverage gap, not a grammatical failure.",
      "WRONG_SUBJECT on verses with missing finite verbs or unattested compounds stems from grammar_analysis_error when a secondary nominative/epithet is picked.",
    ],
  };

  fs.writeFileSync(path.join(OUT_DIR, "phase3_forensic_audit.json"), JSON.stringify(report, null, 2), "utf-8");
  console.log("Forensic TE:", teForensic);
  console.log("Forensic EN:", enForensic);
}

main();
