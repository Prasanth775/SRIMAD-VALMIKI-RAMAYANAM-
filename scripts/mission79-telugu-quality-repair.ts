import type { AuthoringRecord, RecordAuditResult } from "./mission79-telugu-quality-audit";

export interface RepairExample {
  coordinate: string;
  kanda: number;
  classification: string;
  appliedRules: string[];
  englishExplanation: string;
  beforeTelugu: string;
  afterTelugu: string;
}

export interface RepairSummary {
  auditedRecords: number;
  repairedRecords: number;
  unmodifiedHumanVerified: number;
  flaggedForHumanReview: number;
  incompleteLeftUnchanged: number;
  ruleApplicationCounts: Record<string, number>;
  examples: RepairExample[];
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

const DYNASTY_LINEAGE_EN_RE =
  /\b(ikshvaku|raghu|janaka|kakutstha|sagara|solar|lunar|royal|king|sage|brahmarshi|noble|high|great)\b/i;

export function repairSingleRecord(
  rec: AuthoringRecord,
  audit: RecordAuditResult
): { repaired: boolean; afterTelugu: string; appliedRules: string[] } {
  const en = (rec.englishExplanation || "").trim();
  let te = (rec.teluguExplanation || "").trim();
  const original = te;
  const appliedRules: string[] = [];

  // Never modify records that have no safe repairable findings
  const hasSafeFinding = audit.findings.some((f) => f.safeRepairable);
  if (!hasSafeFinding || !te) {
    return { repaired: false, afterTelugu: te, appliedRules };
  }

  const codes = new Set(audit.findings.map((f) => f.code));

  if (codes.has("SEM_SELF_EFFULGENT") && /self[- ]?effulgent|effulgen/i.test(en)) {
    const next = te
      .replace(/ఆత్మగౌరవం\s*కల/g, "తేజోవంతుడైన")
      .replace(/ఆత్మగౌరవం/g, "తేజస్సు");
    if (next !== te) {
      te = next;
      appliedRules.push("SEM_SELF_EFFULGENT");
    }
  }

  if (codes.has("SEM_SELF_COMMANDING") && /self[- ]?command/i.test(en)) {
    const next = te.replace(/స్వీయ\s*ఆదేశం/g, "ఆత్మనిగ్రహం");
    if (next !== te) {
      te = next;
      appliedRules.push("SEM_SELF_COMMANDING");
    }
  }

  if (codes.has("SEM_SELF_CONTROLLED_LITERAL") && /self[- ]?(command|control|restrain)/i.test(en)) {
    const next = te
      .replace(/స్వీయ\s*నియంత్రణ\s*కలిగినవాడు/g, "ఆత్మనిగ్రహం కలిగినవాడు")
      .replace(/స్వీయ\s*నియంత్రణతో/g, "ఆత్మనిగ్రహంతో")
      .replace(/స్వీయ\s*నియంత్రణ/g, "ఆత్మనిగ్రహం")
      .replace(/స్వయం\s*నియంత్రిత/g, "ఆత్మనిగ్రహం గల");
    if (next !== te) {
      te = next;
      appliedRules.push("SEM_SELF_CONTROLLED_LITERAL");
    }
  }

  if (codes.has("SEM_FOLDED_HANDS") && /folded\s+hands|joined\s+palms|palms\s+joined|anjali/i.test(en)) {
    const next = te
      .replace(/చేతులు\s*ముడుచుకొన[ిు]/g, "చేతులు జోడించి")
      .replace(/చేతులు\s*ముడుచుకున్న/g, "చేతులు జోడించిన");
    if (next !== te) {
      te = next;
      appliedRules.push("SEM_FOLDED_HANDS");
    }
  }

  if (codes.has("SEM_GREAT_SOULED_LITERAL") && /great[- ]souled|high[- ]souled|magnanimous/i.test(en)) {
    const next = te
      .replace(/గొప్ప\s*ఆత్మగల\s*రాక్షసులకు/g, "మహాత్ములైన రాక్షసులకు")
      .replace(/గొప్ప\s*ఆత్మగల/g, "మహాత్ముడైన");
    if (next !== te) {
      te = next;
      appliedRules.push("SEM_GREAT_SOULED_LITERAL");
    }
  }

  if (codes.has("CTX_DYNASTY_RACE") && /\brace\b/i.test(en) && DYNASTY_LINEAGE_EN_RE.test(en)) {
    const next = te
      .replace(/ఇ[శ్క్ష]్వాకు\s*రాజు\s*జాతిలో/g, "ఇక్ష్వాకు మహారాజు వంశంలో")
      .replace(/జనకుల\s*జాతిలో/g, "జనక మహారాజు వంశంలో")
      .replace(/రాజు\s*జాతిలో/g, "మహారాజు వంశంలో")
      .replace(/జాతిలో/g, "వంశంలో")
      .replace(/జాతికి/g, "వంశానికి")
      .replace(/జాతిని/g, "వంశాన్ని")
      .replace(/జాతి/g, "వంశం");
    if (next !== te) {
      te = next;
      appliedRules.push("CTX_DYNASTY_RACE");
    }
  }

  if (
    codes.has("CTX_DRAWN_TOWARDS_AFFECTION") &&
    /drawn\s+towards/i.test(en) &&
    /\bLakshmana\b/i.test(en) &&
    /\bRama\b/i.test(en)
  ) {
    const next = te.replace(
      /లక్ష్మణ\s*రాముడి\s*ప్రియమైన\s*సోదరుడు\s*అతని\s*వైపు\s*ఆకర్షించబడతాడు\./g,
      "రాముడి ప్రియమైన సోదరుడైన లక్ష్మణుడు రాముడి పట్ల ఎంతో అనురాగం కలిగి ఉంటాడు."
    );
    if (next !== te) {
      te = next;
      appliedRules.push("CTX_DRAWN_TOWARDS_AFFECTION");
    }
  }

  if (codes.has("CTX_NAME_SPELLING")) {
    const next = te.replace(/ఇశ్వాకు/g, "ఇక్ష్వాకు").replace(/యక్షిని/g, "యక్షిణి");
    if (next !== te) {
      te = next;
      appliedRules.push("CTX_NAME_SPELLING");
    }
  }

  if (codes.has("GRAM_DUPLICATE_WORD")) {
    const next = te.replace(/([\u0C00-\u0C7F]{3,})\s+\1(?=\s|$|[.,!?])/g, (full, w1) =>
      VALID_TELUGU_REDUPLICATIVES.has(w1) ? full : w1
    );
    if (next !== te) {
      te = next;
      appliedRules.push("GRAM_DUPLICATE_WORD");
    }
  }

  if (codes.has("GRAM_PUNCTUATION_SPACING")) {
    const next = te
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      .replace(/(^|\s)"\s+([^\s"])/g, '$1"$2')
      .replace(/([^\s"])\s+"(?=\s|$|[.,!?])/g, '$1"')
      .replace(/([\u0C00-\u0C7F])ః(?=\s|$)/g, "$1:")
      .replace(/,\./g, ".")
      .replace(/\.\.+/g, ".")
      .replace(/\s+([.,!?;:])/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
    if (next !== te) {
      te = next;
      appliedRules.push("GRAM_PUNCTUATION_SPACING");
    }
  }

  return {
    repaired: te !== original && te.length > 0,
    afterTelugu: te,
    appliedRules,
  };
}

export function applySafeRepairs(
  recordsMap: Record<string, AuthoringRecord>,
  auditResults: RecordAuditResult[]
): RepairSummary {
  const byCoord = new Map(auditResults.map((a) => [a.coordinate, a]));
  let repairedRecords = 0;
  let unmodifiedHumanVerified = 0;
  let flaggedForHumanReview = 0;
  let incompleteLeftUnchanged = 0;
  const ruleApplicationCounts: Record<string, number> = {};
  const examplesByKanda = new Map<number, RepairExample[]>();

  for (const rec of Object.values(recordsMap)) {
    const isHv = rec.provenance?.humanVerified === true || rec.authoringStatus === "VERIFIED";
    if (isHv) {
      unmodifiedHumanVerified++;
      continue;
    }

    const audit = byCoord.get(rec.coordinate);
    if (!audit) continue;

    if (audit.classification === "HUMAN_REVIEW_REQUIRED") flaggedForHumanReview++;
    if (audit.classification === "INCOMPLETE") incompleteLeftUnchanged++;

    const beforeTelugu = (rec.teluguExplanation || "").trim();
    const res = repairSingleRecord(rec, audit);
    if (res.repaired) {
      rec.teluguExplanation = res.afterTelugu;
      rec.teluguMeaning = res.afterTelugu;
      rec.conversionStatus = "MISSION79_QUALITY_REPAIRED";
      rec.reviewStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      rec.authoringStatus = "MACHINE_ASSISTED_REVIEW_REQUIRED";
      rec.provenance = {
        ...(rec.provenance || {}),
        humanVerified: false,
        mission79RepairedRules: res.appliedRules,
      };
      repairedRecords++;

      for (const rCode of res.appliedRules) {
        ruleApplicationCounts[rCode] = (ruleApplicationCounts[rCode] || 0) + 1;
      }

      const list = examplesByKanda.get(rec.kanda) || [];
      // Collect up to 10 diverse examples per Kanda (70 total)
      if (list.length < 10) {
        list.push({
          coordinate: rec.coordinate,
          kanda: rec.kanda,
          classification: audit.classification,
          appliedRules: res.appliedRules,
          englishExplanation: (rec.englishExplanation || "").trim(),
          beforeTelugu,
          afterTelugu: res.afterTelugu,
        });
        examplesByKanda.set(rec.kanda, list);
      }
    }
  }

  const examples: RepairExample[] = [];
  for (let k = 1; k <= 7; k++) {
    examples.push(...(examplesByKanda.get(k) || []));
  }

  return {
    auditedRecords: auditResults.length,
    repairedRecords,
    unmodifiedHumanVerified,
    flaggedForHumanReview,
    incompleteLeftUnchanged,
    ruleApplicationCounts,
    examples,
  };
}
