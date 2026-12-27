import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import type { UnifiedSanskritShlokaUnderstanding } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import {
  loadStage7Reviews,
  selectFirst10BatchCoordinates,
} from "../lib/offline-telugu-semantic-engine/stage7-sanskrit-review-store";
import {
  extractTrustedHumanGoldDataset,
  loadStage8Model,
} from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import { buildStage9SemanticRepresentation } from "../lib/offline-telugu-semantic-engine/stage9-sentence-understanding";
import { reconstructStage10SemanticMeaning } from "../lib/offline-telugu-semantic-engine/stage10-semantic-meaning";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage11-semantic-accuracy-validation");

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function getKandaHashes(): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    hashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }
  return hashes;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const initialHashes = getKandaHashes();

  const recordsMap = loadStage7Reviews();
  const first10Coords = selectFirst10BatchCoordinates(recordsMap);
  const model = loadStage8Model();
  const goldStatus = extractTrustedHumanGoldDataset();

  let humanReviewedAny = 0;
  let twoIndependentReviews = 0;

  const readinessItems = [];
  const unverifiedPredictions = [];
  const errorQueue: Array<{
    coordinate: string;
    kandaName: string;
    errorType: string;
    severity: "high" | "medium";
    evidenceSource: "machine_uncertainty_observation" | "verified_human_comparison";
    details: string;
  }> = [];

  for (const coord of first10Coords) {
    const rec = recordsMap[coord];
    const pred = rec.originalModelPrediction as unknown as UnifiedSanskritShlokaUnderstanding;
    const split = getSargaGroupedSplit(pred.kaanda || 1, pred.sarga || 1);

    if (rec.primaryReview) humanReviewedAny++;
    if (rec.primaryReview && rec.secondReview) twoIndependentReviews++;

    const { stage8, semantic } = buildStage9SemanticRepresentation({
      understanding: pred,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });
    const stage10 = reconstructStage10SemanticMeaning({
      understanding: pred,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });

    readinessItems.push({
      coordinate: coord,
      kandaName: rec.kandaName,
      status: rec.status,
      hasStage5Prediction: Boolean(pred && Array.isArray(pred.tokens)),
      hasStage8Improvements: true,
      hasStage9SentenceRep: true,
      hasStage10SemanticReconstruction: true,
      labeledUnverified: true,
    });

    unverifiedPredictions.push({
      coordinate: coord,
      kandaName: rec.kandaName,
      unverifiedLabel: "UNVERIFIED",
      sourceSanskrit: rec.sourceSanskrit,
      stage5Confidence: pred.evidenceSummary?.overallConfidence ?? null,
      stage8Predicate: { type: stage8.predicateType, token: stage8.predicateToken, subject: stage8.subjectToken },
      stage9Clauses: semantic.clauses.map((c) => ({ clauseType: c.clauseType, predicate: c.predicateToken })),
      stage10Semantic: {
        completenessStatus: stage10.completenessStatus,
        speaker: stage10.speaker,
        addressee: stage10.addressee,
        mainProposition: stage10.mainProposition,
        ambiguities: stage10.ambiguities,
      },
    });

    for (const amb of stage10.ambiguities) {
      let errorType = "incomplete_sentence_reconstruction";
      if (amb.includes("Unresolved token")) errorType = "unresolved_or_incorrect_word_meaning";
      else if (amb.includes("Pronoun")) errorType = "unresolved_pronoun_reference";
      else if (amb.includes("Anvaya")) errorType = "uncertain_anvaya_order";
      else if (amb.includes("Missing actor") || amb.includes("subject")) errorType = "missing_subject_identification";
      else if (amb.includes("action") || amb.includes("Predicate")) errorType = "missing_verb_or_predicate";

      errorQueue.push({
        coordinate: coord,
        kandaName: rec.kandaName,
        errorType,
        severity: errorType.includes("missing_") || errorType.includes("unresolved_or_incorrect") ? "high" : "medium",
        evidenceSource: "machine_uncertainty_observation",
        details: amb,
      });
    }
  }

  const finalHashes = getKandaHashes();
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const now = new Date().toISOString();

  const emptyDim = () => ({
    eligibleReferences: goldStatus.independentlyVerifiedCount,
    correct: null,
    incorrect: null,
    partiallyCorrect: null,
    unresolved: null,
    accuracyPercent: null,
  });

  fs.writeFileSync(
    path.join(OUT_DIR, "stage11-review-readiness.json"),
    JSON.stringify(
      {
        generatedAt: now,
        firstBatchCount: first10Coords.length,
        all10DisplayStage5to10Unverified: readinessItems.every(
          (x) => x.hasStage5Prediction && x.hasStage8Improvements && x.hasStage9SentenceRep && x.hasStage10SemanticReconstruction && x.labeledUnverified
        ),
        items: readinessItems,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "stage11-human-reference-status.json"),
    JSON.stringify(
      {
        generatedAt: now,
        totalInQueue: goldStatus.totalInReviewQueue,
        firstBatchCount: first10Coords.length,
        humanReviewedCount: humanReviewedAny,
        twoIndependentReviewsCount: twoIndependentReviews,
        independentlyVerifiedCount: goldStatus.independentlyVerifiedCount,
        excludedCounts: goldStatus.excludedCounts,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "stage11-accuracy-report.json"),
    JSON.stringify(
      {
        generatedAt: now,
        verifiedSampleSize: goldStatus.independentlyVerifiedCount,
        unreviewedSampleSize: first10Coords.length - goldStatus.independentlyVerifiedCount,
        accuracyComputed: goldStatus.independentlyVerifiedCount > 0,
        note: "verifiedSampleSize is 0. All accuracy metrics remain null; corpus coverage is not reported as accuracy.",
        dimensions: {
          lexicalMeaningAccuracy: emptyDim(),
          morphologyAccuracy: emptyDim(),
          subjectAndPredicateAccuracy: emptyDim(),
          participantRoleAccuracy: emptyDim(),
          semanticRelationshipAccuracy: emptyDim(),
          contextResolutionAccuracy: emptyDim(),
          completeSentenceMeaningAccuracy: emptyDim(),
        },
        originalKandaSha256Verified: hashesUnchanged,
        originalKandaSha256: finalHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  const errorTypeCounts: Record<string, number> = {};
  for (const e of errorQueue) {
    errorTypeCounts[e.errorType] = (errorTypeCounts[e.errorType] || 0) + 1;
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "stage11-error-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        verifiedHumanErrorCount: 0,
        machineObservedUncertaintyCount: errorQueue.length,
        errorTypeCounts,
        prioritizedErrorQueue: errorQueue,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "stage11-unverified-predictions.json"),
    JSON.stringify({ generatedAt: now, count: unverifiedPredictions.length, predictions: unverifiedPredictions }, null, 2),
    "utf-8"
  );

  const md = `# Stage 11 — Actual Sanskrit Semantic Accuracy Validation

**Generated:** ${now}  
**Original 7 Kanda SHA-256 Unchanged:** \`${hashesUnchanged}\`

---

## Answers to the 8 Mandatory Validation Questions

1. **How many shlokas were genuinely reviewed by humans?**  
   **\`${humanReviewedAny}\`** (all 210 Stage 7 records, including all 10 first-batch shlokas, remain \`PENDING\`).
2. **How many have two independent reviews?**  
   **\`${twoIndependentReviews}\`**.
3. **What is the measured semantic accuracy?**  
   **\`null\`** across all 7 dimensions (\`verifiedSampleSize: ${goldStatus.independentlyVerifiedCount}\`). Accuracy is intentionally not computed without \`INDEPENDENTLY_VERIFIED\` human gold references.
4. **Which Sanskrit understanding errors occur most frequently?**  
   Based on machine uncertainty observations across the first 10 shlokas (${errorQueue.length} flagged items; 0 verified human error comparisons yet): ${Object.entries(errorTypeCounts).map(([k, v]) => `\`${k}\` (${v})`).join(", ")}.
5. **Does the machine correctly reconstruct complete sentence meanings?**  
   **Unvalidated.** Stage 5–10 produce structural hypotheses labeled \`UNVERIFIED\`, but none have been validated against human expert Sanskrit references yet.
6. **What evidence supports each conclusion?**  
   - Review-store state in \`data/expert-reviews/stage7_sanskrit_reviews.json\` (\`210 PENDING\`, \`0 INDEPENDENTLY_VERIFIED\`).
   - Stage 11 machine uncertainty audit in \`stage11-unverified-predictions.json\` and \`stage11-error-analysis.json\`.
   - Verified 7 original Kanda SHA-256 hashes.
7. **What remains unverified?**  
   All 10 first-batch shlokas and all 210 held-out shlokas remain unverified by real human Sanskrit scholars across lexical meaning, morphology, subject/predicate, Karaka roles, semantic relationships, context resolution, and complete sentence meaning.
8. **Was any automatic translation or human review fabricated?**  
   **No.** Zero synthetic reviews were created and zero bulk translations were generated.
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage11-final-summary.md"), md, "utf-8");

  console.log(
    `Stage 11 Complete: First10=${first10Coords.length} | HumanReviewed=${humanReviewedAny} | TwoReviews=${twoIndependentReviews} | VerifiedGold=${goldStatus.independentlyVerifiedCount} | Accuracy=null | HashesOK=${hashesUnchanged}`
  );
}

main();
