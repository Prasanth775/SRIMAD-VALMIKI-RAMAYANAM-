import fs from "node:fs";
import path from "node:path";

export type AuditClassification =
  | "CORRECT"
  | "MINOR_GRAMMAR"
  | "SEMANTIC_ERROR"
  | "CONTEXT_ERROR"
  | "INCOMPLETE"
  | "HUMAN_REVIEW_REQUIRED";

export interface AuthoringRecord {
  coordinate: string;
  kanda: number;
  kandaName?: string;
  sarga: number;
  shloka: number;
  uploadedSanskrit?: string;
  canonicalSanskrit?: string;
  englishTranslation?: string;
  englishExplanation?: string;
  teluguTranslation?: string | null;
  teluguExplanation?: string | null;
  teluguMeaning?: string | null;
  matchType?: string | null;
  reviewStatus?: string;
  authoringStatus?: string;
  provenance?: {
    uploadedSource?: string | null;
    authoringMethod?: string;
    sourceDataset?: string;
    sourceLang?: string;
    targetLang?: string;
    humanVerified?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface AuditFinding {
  code: string;
  category: Exclude<AuditClassification, "CORRECT">;
  safeRepairable: boolean;
  description: string;
  evidence: string;
}

export interface RecordAuditResult {
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  classification: AuditClassification;
  findings: AuditFinding[];
}

export interface QualityAuditReport {
  totalRecords: number;
  humanVerifiedPreserved: number;
  auditedRecords: number;
  countsByClassification: Record<AuditClassification, number>;
  issueCodeCounts: Record<string, number>;
  byKanda: Record<string, Record<AuditClassification, number>>;
  sampleIssues: Record<string, Array<{ coordinate: string; en: string; te: string; findings: string[] }>>;
}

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

const TELUGU_NEGATION_RE =
  /(కాదు|కాద|కాని|కాక|లేదు|లేద|లేక|లేని|లేరు|లేవు|లేము|లేను|వద్దు|వద్ద|నిరాకరించ|ఆప|తప్ప|నిషేధ|కూడదు|మరచి|విడిచి|వదిల|వదులు|తెలియని|చేయని|పొందని|లేకుండా|కాకుండా|నివారించ|అసంభవం|అసాధ్యం|అసత్యం|అధర్మం|నిరర్థకం|శూన్యం|రహిత|హీన)/;

const DYNASTY_LINEAGE_EN_RE =
  /\b(ikshvaku|raghu|janaka|kakutstha|sagara|solar|lunar|royal|king|sage|brahmarshi|noble|high|great)\b/i;

export function auditSingleRecord(rec: AuthoringRecord): RecordAuditResult {
  const en = (rec.englishExplanation || "").trim();
  const te = (rec.teluguExplanation || "").trim();
  const findings: AuditFinding[] = [];

  if (!te) {
    findings.push({
      code: "EMPTY_TELUGU",
      category: "INCOMPLETE",
      safeRepairable: false,
      description: "Telugu explanation is empty.",
      evidence: en.slice(0, 120),
    });
  }

  // 1. Mandatory & discovered semantic errors
  if (/ఆత్మగౌరవ/.test(te) && /self[- ]?effulgent|effulgen/i.test(en)) {
    findings.push({
      code: "SEM_SELF_EFFULGENT",
      category: "SEMANTIC_ERROR",
      safeRepairable: true,
      description: "'self-effulgent' mistranslated as 'ఆత్మగౌరవం' instead of 'తేజోవంతుడు'.",
      evidence: en.slice(0, 140),
    });
  }

  if (/స్వీయ\s*ఆదేశ/.test(te) && /self[- ]?command/i.test(en)) {
    findings.push({
      code: "SEM_SELF_COMMANDING",
      category: "SEMANTIC_ERROR",
      safeRepairable: true,
      description: "'self-commanding' mistranslated as 'స్వీయ ఆదేశం' instead of 'ఆత్మనిగ్రహం కలిగినవాడు'.",
      evidence: en.slice(0, 140),
    });
  }

  if (
    (/స్వీయ\s*నియంత్రణ|స్వయం\s*నియంత్రిత/.test(te)) &&
    /self[- ]?(command|control|restrain)/i.test(en)
  ) {
    findings.push({
      code: "SEM_SELF_CONTROLLED_LITERAL",
      category: "SEMANTIC_ERROR",
      safeRepairable: true,
      description: "Literal 'స్వీయ నియంత్రణ / స్వయం నియంత్రిత' should be natural 'ఆత్మనిగ్రహం కలిగినవాడు / ఆత్మనిగ్రహం గల'.",
      evidence: en.slice(0, 140),
    });
  }

  if (/చేతులు\s*ముడుచుకొ/.test(te) && /folded\s+hands|joined\s+palms|palms\s+joined|anjali/i.test(en)) {
    findings.push({
      code: "SEM_FOLDED_HANDS",
      category: "SEMANTIC_ERROR",
      safeRepairable: true,
      description: "'with folded hands' (anjali) mistranslated as 'చేతులు ముడుచుకొని' instead of 'చేతులు జోడించి'.",
      evidence: en.slice(0, 140),
    });
  }

  if (/గొప్ప\s*ఆత్మగల/.test(te) && /great[- ]souled|high[- ]souled|magnanimous/i.test(en)) {
    findings.push({
      code: "SEM_GREAT_SOULED_LITERAL",
      category: "SEMANTIC_ERROR",
      safeRepairable: true,
      description: "Literal 'గొప్ప ఆత్మగల' should be natural 'మహాత్ముడైన / మహాత్ములైన'.",
      evidence: en.slice(0, 140),
    });
  }

  // 2. Context errors: dynasty race, Lakshmana-Rama affection, name spelling
  if (/జాతి/.test(te) && /\brace\b/i.test(en) && DYNASTY_LINEAGE_EN_RE.test(en)) {
    findings.push({
      code: "CTX_DYNASTY_RACE",
      category: "CONTEXT_ERROR",
      safeRepairable: true,
      description: "Royal/sage lineage 'race' translated as 'జాతి' instead of 'వంశం'.",
      evidence: en.slice(0, 140),
    });
  }

  if (
    /ఆకర్షించబడ/.test(te) &&
    /drawn\s+towards/i.test(en) &&
    /\bLakshmana\b/i.test(en) &&
    /\bRama\b/i.test(en)
  ) {
    findings.push({
      code: "CTX_DRAWN_TOWARDS_AFFECTION",
      category: "CONTEXT_ERROR",
      safeRepairable: true,
      description: "Lakshmana's devotion to Rama ('drawn towards') rendered unnaturally as 'ఆకర్షించబడతాడు' instead of 'ఎంతో అనురాగం కలిగి ఉంటాడు'.",
      evidence: en.slice(0, 140),
    });
  }

  if (/ఇశ్వాకు/.test(te) || /యక్షిని/.test(te)) {
    findings.push({
      code: "CTX_NAME_SPELLING",
      category: "CONTEXT_ERROR",
      safeRepairable: true,
      description: "Transliteration spelling error ('ఇశ్వాకు' -> 'ఇక్ష్వాకు' or 'యక్షిని' -> 'యక్షిణి').",
      evidence: te.slice(0, 140),
    });
  }

  // 3. Grammar / readability / punctuation / non-idiomatic duplication
  if (/\(\s+[^\s)]|\s+\)/.test(te) || /(?:^|\s)"\s+[\u0C00-\u0C7F]/.test(te) || /[\u0C00-\u0C7F]ః(?:\s|$)/.test(te) || /\.\.+|,\./.test(te)) {
    findings.push({
      code: "GRAM_PUNCTUATION_SPACING",
      category: "MINOR_GRAMMAR",
      safeRepairable: true,
      description: "Spacing inside parentheses/quotes, visarga used as colon, or broken punctuation.",
      evidence: te.slice(0, 140),
    });
  }

  const dupMatch = te.match(/([\u0C00-\u0C7F]{3,})\s+\1(?=\s|$|[.,!?])/);
  if (dupMatch && !VALID_TELUGU_REDUPLICATIVES.has(dupMatch[1])) {
    findings.push({
      code: "GRAM_DUPLICATE_WORD",
      category: "MINOR_GRAMMAR",
      safeRepairable: true,
      description: `Accidental duplicate Telugu token '${dupMatch[1]} ${dupMatch[1]}'.`,
      evidence: te.slice(0, 140),
    });
  }

  // 4. Completeness & Negation safety check (flag for human review, never guess)
  const enWords = en.split(/\s+/).filter(Boolean).length;
  const teWords = te.split(/\s+/).filter(Boolean).length;
  if (enWords >= 15 && teWords > 0 && teWords / enWords < 0.28) {
    findings.push({
      code: "INC_SHORT_OUTPUT",
      category: "INCOMPLETE",
      safeRepairable: false,
      description: `Telugu output (${teWords} words) is disproportionately short for English source (${enWords} words).`,
      evidence: en.slice(0, 120),
    });
  }

  if (
    /\b(do not|did not|does not|will not|would not|should not|must not|cannot|can not|never)\b/i.test(en) &&
    !TELUGU_NEGATION_RE.test(te)
  ) {
    findings.push({
      code: "REV_POSSIBLE_MISSING_NEGATION",
      category: "HUMAN_REVIEW_REQUIRED",
      safeRepairable: false,
      description: "English contains explicit clause negation without a standard Telugu negation marker.",
      evidence: en.slice(0, 140),
    });
  }

  // Determine overall classification priority:
  // CONTEXT_ERROR > SEMANTIC_ERROR > INCOMPLETE > HUMAN_REVIEW_REQUIRED > MINOR_GRAMMAR > CORRECT
  let classification: AuditClassification = "CORRECT";
  if (findings.some((f) => f.category === "CONTEXT_ERROR")) classification = "CONTEXT_ERROR";
  else if (findings.some((f) => f.category === "SEMANTIC_ERROR")) classification = "SEMANTIC_ERROR";
  else if (findings.some((f) => f.category === "INCOMPLETE")) classification = "INCOMPLETE";
  else if (findings.some((f) => f.category === "HUMAN_REVIEW_REQUIRED")) classification = "HUMAN_REVIEW_REQUIRED";
  else if (findings.some((f) => f.category === "MINOR_GRAMMAR")) classification = "MINOR_GRAMMAR";

  return {
    coordinate: rec.coordinate,
    kanda: rec.kanda,
    sarga: rec.sarga,
    shloka: rec.shloka,
    classification,
    findings,
  };
}

export function auditAllTranslations(recordsMap: Record<string, AuthoringRecord>): {
  results: RecordAuditResult[];
  report: QualityAuditReport;
} {
  const countsByClassification: Record<AuditClassification, number> = {
    CORRECT: 0,
    MINOR_GRAMMAR: 0,
    SEMANTIC_ERROR: 0,
    CONTEXT_ERROR: 0,
    INCOMPLETE: 0,
    HUMAN_REVIEW_REQUIRED: 0,
  };
  const issueCodeCounts: Record<string, number> = {};
  const byKanda: Record<string, Record<AuditClassification, number>> = {};
  const sampleIssues: QualityAuditReport["sampleIssues"] = {};

  let totalRecords = 0;
  let humanVerifiedPreserved = 0;
  const results: RecordAuditResult[] = [];

  for (const rec of Object.values(recordsMap)) {
    totalRecords++;
    const isHv = rec.provenance?.humanVerified === true || rec.authoringStatus === "VERIFIED";
    if (isHv) {
      humanVerifiedPreserved++;
      continue;
    }

    const res = auditSingleRecord(rec);
    results.push(res);
    countsByClassification[res.classification]++;

    const kKey = String(rec.kanda);
    if (!byKanda[kKey]) {
      byKanda[kKey] = {
        CORRECT: 0,
        MINOR_GRAMMAR: 0,
        SEMANTIC_ERROR: 0,
        CONTEXT_ERROR: 0,
        INCOMPLETE: 0,
        HUMAN_REVIEW_REQUIRED: 0,
      };
    }
    byKanda[kKey][res.classification]++;

    for (const f of res.findings) {
      issueCodeCounts[f.code] = (issueCodeCounts[f.code] || 0) + 1;
      if (!sampleIssues[f.code]) sampleIssues[f.code] = [];
      if (sampleIssues[f.code].length < 5) {
        sampleIssues[f.code].push({
          coordinate: rec.coordinate,
          en: (rec.englishExplanation || "").slice(0, 140),
          te: (rec.teluguExplanation || "").slice(0, 140),
          findings: res.findings.map((x) => x.code),
        });
      }
    }
  }

  return {
    results,
    report: {
      totalRecords,
      humanVerifiedPreserved,
      auditedRecords: results.length,
      countsByClassification,
      issueCodeCounts,
      byKanda,
      sampleIssues,
    },
  };
}

if (require.main === module) {
  const ROOT = process.cwd();
  const authoringPath = path.join(ROOT, "data/translations/te_shloka_authoring.json");
  const data = JSON.parse(fs.readFileSync(authoringPath, "utf8"));
  const { report } = auditAllTranslations(data.records);
  const outPath = path.join(ROOT, "reports/semantic-learning/mission79-quality-report.json");
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify({ ...report, sampleIssues: undefined }, null, 2));
}
