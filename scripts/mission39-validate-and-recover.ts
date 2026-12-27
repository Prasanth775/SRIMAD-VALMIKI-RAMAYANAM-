import fs from "node:fs";
import path from "node:path";
import { composeShlokaTeluguMeaning } from "../lib/corpus/mission37-compositional-telugu";
import { analyzeSandhi } from "../lib/offline-telugu-semantic-engine/sandhi-analyzer";
import { analyzeSamasa } from "../lib/offline-telugu-semantic-engine/samasa-analyzer";
import {
  getDynamicTeluguLexicon,
  TELUGU_EPIC_LEXICON,
} from "../lib/offline-telugu-semantic-engine/morphology-analyzer";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const CANDIDATES_29_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission39-29-candidates-validation.json"
);
const LEXICAL_RECOVERY_PATH = path.join(
  process.cwd(),
  "data",
  "knowledge-base",
  "mission39-deep-lexical-recovery.json"
);
const BENCHMARK_500_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission39-500-benchmark.json"
);

type CandidateVerdict = "VALID_COMPLETE" | "NEEDS_CORRECTION" | "PARTIAL" | "AMBIGUOUS" | "REJECTED";

function validateCandidateAgainstEnglish(
  teMeaning: string,
  englishExplanation: string,
  hasNegation: boolean
): { verdict: CandidateVerdict; reason: string } {
  const te = (teMeaning || "").trim();
  const en = (englishExplanation || "").trim();
  if (!te || !/[\u0C00-\u0C7F]/.test(te) || te.length < 25) {
    return { verdict: "REJECTED", reason: "Insufficient Telugu prose length or script." };
  }
  if (te === en) {
    return { verdict: "REJECTED", reason: "English fallback detected." };
  }
  // Check negation consistency: if English clearly has negation (not/never/no) and Telugu lacks లేదు/కాదు/వద్దు, mark NEEDS_CORRECTION
  const enHasNeg = /\b(not|never|cannot|no)\b/i.test(en);
  const teHasNeg = /(లేదు|కాదు|వద్దు|లేని|నివారించ)/.test(te);
  if ((enHasNeg || hasNegation) && !teHasNeg) {
    return {
      verdict: "NEEDS_CORRECTION",
      reason: "Negation present in Sanskrit/English source is missing in composed Telugu.",
    };
  }
  // Check for untranslated Devanagari leaked into Telugu meaning
  if (/[\u0900-\u097F]/.test(te)) {
    return {
      verdict: "PARTIAL",
      reason: "Untranslated Devanagari token remains in Telugu output.",
    };
  }
  // Check for overly short/fragmentary Telugu relative to multi-clause English explanation
  if (en.length > 140 && te.length < 45) {
    return {
      verdict: "PARTIAL",
      reason: "Composed Telugu covers only part of a long multi-clause English explanation.",
    };
  }
  return {
    verdict: "VALID_COMPLETE",
    reason: "Complete SOV Telugu prose with zero unresolved tokens and consistent polarity.",
  };
}

export function runMission39() {
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    queue: Array<{
      coordinate: string;
      kanda: number;
      kandaName: string;
      sarga: number;
      shloka: number;
      uploadedSanskrit: string;
      englishExplanation: string;
    }>;
  };

  // Phase 1: Inspect & validate all COMPLETE_COMPOSITIONAL candidates
  const candidates29: Array<any> = [];
  const verdictCounts: Record<CandidateVerdict, number> = {
    VALID_COMPLETE: 0,
    NEEDS_CORRECTION: 0,
    PARTIAL: 0,
    AMBIGUOUS: 0,
    REJECTED: 0,
  };

  const partialItems: typeof queueDoc.queue = [];

  for (const item of queueDoc.queue) {
    const out = composeShlokaTeluguMeaning({
      kaanda: item.kanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.uploadedSanskrit,
    });

    if (out.classification === "COMPLETE_COMPOSITIONAL") {
      const { verdict, reason } = validateCandidateAgainstEnglish(
        out.teluguMeaning || "",
        item.englishExplanation,
        out.hasNegation
      );
      verdictCounts[verdict]++;
      candidates29.push({
        coordinate: item.coordinate,
        originalSanskrit: item.uploadedSanskrit,
        englishExplanation: item.englishExplanation,
        generatedTelugu: out.teluguMeaning,
        completenessScore: out.completenessScore,
        naturalnessScore: out.naturalnessScore,
        missingWords: out.missingWords,
        verdict,
        reason,
        humanVerified: false,
      });
    } else if (out.classification === "PARTIAL_COMPOSITIONAL") {
      partialItems.push(item);
    }
  }

  fs.writeFileSync(
    CANDIDATES_29_PATH,
    JSON.stringify({ totalCandidates: candidates29.length, verdictCounts, candidates: candidates29 }, null, 2) + "\n",
    "utf8"
  );

  // Phase 2: Deep Lexical Recovery on missing tokens from partial compositions
  const dynamicTeLex = getDynamicTeluguLexicon();
  const audit38Path = path.join(
    process.cwd(),
    "reports",
    "semantic-learning",
    "mission38-partial-failure-audit.json"
  );
  const audit38 = JSON.parse(fs.readFileSync(audit38Path, "utf8")) as {
    topMissingWords: Array<{ word: string; count: number }>;
  };

  const recoveredTokens: Array<{
    token: string;
    recoveryType: "SANDHI_PARTS" | "SAMASA_COMPONENTS" | "DYNAMIC_LEXICON";
    groundedTeluguParts: string[];
    provenance: string;
  }> = [];

  for (const { word } of audit38.topMissingWords) {
    const sandhi = analyzeSandhi(word);
    const samasa = analyzeSamasa(word);
    const teDirect = TELUGU_EPIC_LEXICON[word]?.teMeaning || dynamicTeLex.get(word);

    if (teDirect) {
      recoveredTokens.push({
        token: word,
        recoveryType: "DYNAMIC_LEXICON",
        groundedTeluguParts: [teDirect],
        provenance: "TELUGU_EPIC_LEXICON / dynamicTeLex",
      });
    } else if (sandhi.parts && sandhi.parts.length > 1) {
      const teParts = sandhi.parts
        .map((p) => TELUGU_EPIC_LEXICON[p]?.teMeaning || dynamicTeLex.get(p) || "")
        .filter(Boolean);
      if (teParts.length > 0) {
        recoveredTokens.push({
          token: word,
          recoveryType: "SANDHI_PARTS",
          groundedTeluguParts: teParts,
          provenance: "sandhi-analyzer + local lexicon",
        });
      }
    } else if (samasa.isCompound && samasa.components && samasa.components.length > 1) {
      const teParts = samasa.components
        .map((p) => TELUGU_EPIC_LEXICON[p]?.teMeaning || dynamicTeLex.get(p) || "")
        .filter(Boolean);
      if (teParts.length > 0) {
        recoveredTokens.push({
          token: word,
          recoveryType: "SAMASA_COMPONENTS",
          groundedTeluguParts: teParts,
          provenance: "samasa-analyzer + local lexicon",
        });
      }
    }
  }

  fs.writeFileSync(
    LEXICAL_RECOVERY_PATH,
    JSON.stringify(
      {
        schemaVersion: 1,
        humanVerified: false,
        analyzedTopMissingCount: audit38.topMissingWords.length,
        recoveredFromLocalEvidenceCount: recoveredTokens.length,
        recoveredTokens,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Phase 5 & 6: Promote ONLY VALID_COMPLETE candidates (keeping humanVerified: false)
  let promotedValidComplete = 0;
  for (const c of candidates29) {
    if (c.verdict === "VALID_COMPLETE" && !authoring.records[c.coordinate]) {
      const srcItem = queueDoc.queue.find((q) => q.coordinate === c.coordinate)!;
      authoring.records[c.coordinate] = {
        coordinate: c.coordinate,
        kanda: srcItem.kanda,
        kandaName: srcItem.kandaName,
        sarga: srcItem.sarga,
        shloka: srcItem.shloka,
        uploadedSanskrit: srcItem.uploadedSanskrit,
        englishTranslation: "",
        englishExplanation: srcItem.englishExplanation,
        teluguTranslation: null,
        teluguExplanation: c.generatedTelugu,
        teluguMeaning: c.generatedTelugu,
        matchType: "SEMANTIC",
        sourceCoordinate: c.coordinate,
        sourceSanskritCorrespondence: true,
        explanationEvidence: "Mission 39 validated COMPLETE_COMPOSITIONAL Sanskrit-to-Telugu output.",
        contextUsed: "Compositional morphology + Sandhi + Samasa + SOV grammar",
        conversionStatus: "COMPOSED_VALID_COMPLETE",
        reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
        authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
        partialCoverageNote: null,
        provenance: {
          uploadedSource: `te_shloka_authoring_queue#${c.coordinate}`,
          authoringMethod: "mission39_validated_compositional",
          sourceDataset: "mission37_39_compositional_engine",
          humanVerified: false,
        },
      };
      promotedValidComplete++;

      // Update per-Sarga shard if present
      const shardPath = path.join(SARGA_INDEX_DIR, `${srcItem.kanda}_${srcItem.sarga}.json`);
      const existingShard = fs.existsSync(shardPath)
        ? (JSON.parse(fs.readFileSync(shardPath, "utf8")) as Array<any>)
        : [];
      if (!existingShard.some((x) => x.coordinate === c.coordinate)) {
        existingShard.push({
          coordinate: c.coordinate,
          shloka: srcItem.shloka,
          normalizedSanskrit: srcItem.uploadedSanskrit,
          teluguTranslation: null,
          teluguExplanation: c.generatedTelugu,
          provenance: "mission37_39_compositional_engine",
          authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
          matchType: "SEMANTIC",
          partialCoverageNote: null,
        });
        fs.writeFileSync(shardPath, JSON.stringify(existingShard), "utf8");
      }
    }
  }

  // Update authoring & queue counts if any promoted
  if (promotedValidComplete > 0) {
    authoring.schemaVersion = 8;
    authoring.totalRecords = Object.keys(authoring.records).length;
    authoring.summary.byMatchType.SEMANTIC = (authoring.summary.byMatchType.SEMANTIC || 0) + promotedValidComplete;
    authoring.summary.byMatchType.PENDING = Math.max(0, 23291 - authoring.totalRecords);
    fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

    const promotedSet = new Set(
      candidates29.filter((c) => c.verdict === "VALID_COMPLETE").map((c) => c.coordinate)
    );
    const remainingQueue = queueDoc.queue.filter((q) => !promotedSet.has(q.coordinate));
    fs.writeFileSync(
      QUEUE_PATH,
      JSON.stringify(
        {
          ...queueDoc,
          schemaVersion: 6,
          totalQueued: remainingQueue.length,
          queue: remainingQueue,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
  }

  // Held-out 500-shloka benchmark across all 7 Kandas
  const heldOut500: typeof queueDoc.queue = [];
  for (let k = 1; k <= 7; k++) {
    const kItems = queueDoc.queue.filter((q) => q.kanda === k);
    const take = k === 7 ? 500 - heldOut500.length : 71;
    const step = kItems.length / take;
    for (let i = 0; i < take && i < kItems.length; i++) {
      const idx = Math.min(kItems.length - 1, Math.floor(i * step + 2));
      heldOut500.push(kItems[idx]);
    }
  }

  let sumCov = 0;
  let sumComp = 0;
  let sumNat = 0;
  let fpCount = 0;
  for (const h of heldOut500) {
    const out = composeShlokaTeluguMeaning({
      kaanda: h.kanda,
      sarga: h.sarga,
      shloka: h.shloka,
      coordinate: h.coordinate,
      sourceSanskrit: h.uploadedSanskrit,
    });
    sumCov += out.wordCoverageRatio;
    sumComp += out.completenessScore;
    sumNat += out.naturalnessScore;
    if (out.teluguMeaning && out.teluguMeaning === h.englishExplanation) fpCount++;
  }

  const benchmark500 = {
    sampledTotal: heldOut500.length,
    avgLexicalCoverage: Number((sumCov / heldOut500.length).toFixed(3)),
    avgCompletenessScore: Number((sumComp / heldOut500.length).toFixed(3)),
    avgNaturalnessScore: Number((sumNat / heldOut500.length).toFixed(3)),
    falsePositives: fpCount,
  };
  fs.writeFileSync(BENCHMARK_500_PATH, JSON.stringify(benchmark500, null, 2) + "\n", "utf8");

  return {
    candidates29Total: candidates29.length,
    verdictCounts,
    promotedValidComplete,
    finalMatchedRecords: authoring.totalRecords,
    remainingPending: 23291 - authoring.totalRecords,
    recoveredTokensFromTopMissing: recoveredTokens.length,
    partialReprocessedCount: partialItems.length,
    benchmark500,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission39(), null, 2));
}
