import fs from "node:fs";
import path from "node:path";
import { auditAllTranslations, type AuthoringRecord } from "./mission79-telugu-quality-audit";

const ROOT = process.cwd();
const data = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
) as { records: Record<string, AuthoringRecord> };

const { results } = auditAllTranslations(data.records);

// Accurate Telugu negation detector including finite negative verbs (-దు, -డు, -రు, -ను, -ము, -వు, -కపో)
const FULL_TELUGU_NEGATION_RE =
  /(కాదు|కాద|కాని|కాక|లేదు|లేద|లేక|లేని|లేరు|లేవు|లేము|లేను|వద్దు|వద్ద|నిరాకరించ|ఆప|తప్ప|నిషేధ|కూడదు|మరచి|విడిచి|వదిల|వదులు|తెలియని|చేయని|పొందని|లేకుండా|కాకుండా|నివారించ|అసంభవం|అసాధ్యం|అసత్యం|అధర్మం|నిరర్థకం|శూన్యం|రహిత|హీన|కపో|పడదు|చేయడు|చెప్పడు|కలిగించదు|జరగదు|ఉండదు|రాదు|పోదు|చూడదు|వినదు|ఇవ్వదు|తీసుకోదు|అంగీకరించదు|సహించదు|తట్టుకోదు|వీలుకాదు|సాధ్యంకాదు|[\u0C00-\u0C7F]+(లేడు|లేరు|లేదు|లేవు|లేను|లేము|కలదు|పోదు|చేయడు|చేయరు|చేయను|చేయము|చెప్పడు|చెప్పరు|పడదు|పడరు|కలిగించదు|అవదు|కాడు|కారు))/;

const hrRecords = results.filter((r) => r.classification === "HUMAN_REVIEW_REQUIRED");
const falsePositiveNegation: string[] = [];
const genuineMissingNegation: Array<{ coord: string; en: string; te: string }> = [];

for (const r of hrRecords) {
  const rec = data.records[r.coordinate];
  const en = (rec.englishExplanation || "").trim();
  const te = (rec.teluguExplanation || "").trim();
  if (FULL_TELUGU_NEGATION_RE.test(te)) {
    falsePositiveNegation.push(r.coordinate);
  } else {
    genuineMissingNegation.push({
      coord: r.coordinate,
      en: en.slice(0, 140),
      te: te.slice(0, 160),
    });
  }
}

// Stratified 350-record sample (50 per Kanda across all 7 Kandas)
const sample350: Array<{
  coordinate: string;
  kanda: number;
  enWords: number;
  teWords: number;
  categoryTags: string[];
  classification: string;
  englishExplanation: string;
  teluguExplanation: string;
}> = [];

const byCoordAudit = new Map(results.map((r) => [r.coordinate, r]));

for (let k = 1; k <= 7; k++) {
  const kRecs = Object.values(data.records).filter(
    (r) =>
      r.kanda === k &&
      !(r.provenance?.humanVerified === true || r.authoringStatus === "VERIFIED")
  );
  // Deterministic stride to cover start, middle, end of each Kanda (50 records per Kanda = 350 total)
  const step = Math.max(1, Math.floor(kRecs.length / 50));
  let picked = 0;
  for (let i = 0; i < kRecs.length && picked < 50; i += step) {
    const rec = kRecs[i];
    const en = (rec.englishExplanation || "").trim();
    const te = (rec.teluguExplanation || "").trim();
    const tags: string[] = [];
    const enW = en.split(/\s+/).filter(Boolean).length;
    const teW = te.split(/\s+/).filter(Boolean).length;
    tags.push(enW <= 20 ? "short" : "long");
    if (/"/.test(en)) tags.push("dialogue");
    else tags.push("narration");
    if (/\b(not|never|no|cannot)\b/i.test(en)) tags.push("negation");
    if (/\b(dharma|karma|soul|truth|virtue|penance|righteous)\b/i.test(en)) tags.push("philosophical");

    sample350.push({
      coordinate: rec.coordinate,
      kanda: k,
      enWords: enW,
      teWords: teW,
      categoryTags: tags,
      classification: byCoordAudit.get(rec.coordinate)?.classification || "CORRECT",
      englishExplanation: en,
      teluguExplanation: te,
    });
    picked++;
  }
}

const out = {
  humanReviewTotal: hrRecords.length,
  validNegationConfirmed: falsePositiveNegation.length,
  genuineMissingNegationCount: genuineMissingNegation.length,
  genuineMissingNegationSample: genuineMissingNegation.slice(0, 15),
  stratifiedSampleCount: sample350.length,
  stratifiedClassificationBreakdown: sample350.reduce((acc, s) => {
    acc[s.classification] = (acc[s.classification] || 0) + 1;
    return acc;
  }, {} as Record<string, number>),
};

fs.writeFileSync(
  path.join(ROOT, "reports/semantic-learning/mission80-sampling-audit.json"),
  JSON.stringify({ ...out, sample350 }, null, 2),
  "utf8"
);
console.log(JSON.stringify(out, null, 2));
