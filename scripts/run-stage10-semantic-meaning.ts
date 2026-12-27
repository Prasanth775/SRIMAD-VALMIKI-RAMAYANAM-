import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit, type SargaSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { extractTrustedHumanGoldDataset, loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import {
  reconstructStage10SemanticMeaning,
  type Stage10SemanticMeaning,
} from "../lib/offline-telugu-semantic-engine/stage10-semantic-meaning";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage10-semantic-understanding");
const STAGE6_PRED_PATH = path.join(ROOT, "reports", "stage6-independent-sanskrit-audit", "stage6_210_test_predictions.json");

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

  const { shlokasByKanda } = loadAndValidateOriginalCorpus();
  const corpusItems = Array.from(shlokasByKanda.values()).flat();
  const s6 = JSON.parse(fs.readFileSync(STAGE6_PRED_PATH, "utf-8"));
  const heldout210Coords = new Set<string>((s6.predictions || []).map((p: any) => p.coordinate));

  const model = loadStage8Model();
  const goldStatus = extractTrustedHumanGoldDataset();

  const splitStats: Record<SargaSplit, number> = { train: 0, validation: 0, test: 0 };
  const completenessCounts = { STRUCTURALLY_COMPLETE: 0, PARTIAL_PROPOSITION: 0, INSUFFICIENT_EVIDENCE: 0 };
  const heldoutCompleteness = { STRUCTURALLY_COMPLETE: 0, PARTIAL_PROPOSITION: 0, INSUFFICIENT_EVIDENCE: 0 };

  let mainPropGrounded = 0;
  let secondaryPropTotal = 0;
  let speakerDetected = 0;
  let addresseeDetected = 0;
  let actorCount = 0;
  let objectCount = 0;
  let recipientCount = 0;
  let instrumentCount = 0;
  let locationCount = 0;
  let dependsOnContextCount = 0;
  let pronounsTotal = 0;
  let pronounsResolved = 0;
  let pronounsAmbiguous = 0;
  let pronounsUnresolved = 0;

  const errorCategoryCounts: Record<string, number> = {
    missing_or_misclassified_predicate: 0,
    missing_participant_or_actor: 0,
    unresolved_anvaya: 0,
    ambiguous_pronoun: 0,
    incomplete_proposition: 0,
  };
  const prioritizedHeldoutErrors: Array<{ coordinate: string; completeness: string; ambiguities: string[] }> = [];
  const sampleHeldoutMeanings: Stage10SemanticMeaning[] = [];

  let prevKey = "";
  let prevCtx = createInitialSargaContext(1, 1);

  for (const item of corpusItems) {
    const split = getSargaGroupedSplit(item.kaanda, item.sarga);
    splitStats[split]++;

    const sKey = `${item.kaanda}.${item.sarga}`;
    if (sKey !== prevKey) {
      prevCtx = createInitialSargaContext(item.kaanda, item.sarga);
      prevKey = sKey;
    }

    const { understanding, nextContext } = understandSanskritShlokaUnified({
      kaanda: item.kaanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.sourceSanskrit,
      split,
      prevContext: prevCtx,
    });
    prevCtx = nextContext;

    const meaning = reconstructStage10SemanticMeaning({
      understanding,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });

    completenessCounts[meaning.completenessStatus]++;
    if (meaning.mainProposition.grounded) mainPropGrounded++;
    secondaryPropTotal += meaning.secondaryPropositions.length;
    if (meaning.speaker.name) speakerDetected++;
    if (meaning.addressee.name) addresseeDetected++;
    if (meaning.participantsAndRoles.agentOrSubject.token) actorCount++;
    if (meaning.participantsAndRoles.object.token) objectCount++;
    if (meaning.participantsAndRoles.recipient.token) recipientCount++;
    if (meaning.participantsAndRoles.instrument.token) instrumentCount++;
    if (meaning.participantsAndRoles.location.token) locationCount++;
    if (meaning.contextDependencies.dependsOnSargaContext) dependsOnContextCount++;

    for (const pr of meaning.contextDependencies.pronounResolutions) {
      pronounsTotal++;
      if (pr.status === "resolved_unambiguous") pronounsResolved++;
      else if (pr.status === "ambiguous_multiple_candidates") pronounsAmbiguous++;
      else pronounsUnresolved++;
    }

    if (!meaning.mainProposition.actionOrState || meaning.mainProposition.predicateType === "unresolved") {
      errorCategoryCounts.missing_or_misclassified_predicate++;
    }
    if (!meaning.mainProposition.actor) {
      errorCategoryCounts.missing_participant_or_actor++;
    }
    if (meaning.alternativeInterpretations.anvayaAlternatives.length > 0 || meaning.ambiguities.some((a) => a.includes("Anvaya"))) {
      errorCategoryCounts.unresolved_anvaya++;
    }
    if (meaning.contextDependencies.pronounResolutions.some((p) => p.status !== "resolved_unambiguous")) {
      errorCategoryCounts.ambiguous_pronoun++;
    }
    if (meaning.completenessStatus !== "STRUCTURALLY_COMPLETE") {
      errorCategoryCounts.incomplete_proposition++;
    }

    if (heldout210Coords.has(item.coordinate)) {
      heldoutCompleteness[meaning.completenessStatus]++;
      if (meaning.ambiguities.length > 0) {
        prioritizedHeldoutErrors.push({
          coordinate: item.coordinate,
          completeness: meaning.completenessStatus,
          ambiguities: meaning.ambiguities,
        });
      }
      if (sampleHeldoutMeanings.length < 20) {
        sampleHeldoutMeanings.push(meaning);
      }
    }
  }

  const finalHashes = getKandaHashes();
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const now = new Date().toISOString();
  const pct = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);

  fs.writeFileSync(
    path.join(OUT_DIR, "semantic-baseline.json"),
    JSON.stringify(
      {
        generatedAt: now,
        totalCanonicalShlokas: corpusItems.length,
        splits: splitStats,
        completenessCounts,
        heldout210Completeness: heldoutCompleteness,
        humanVerifiedReferencesAvailable: goldStatus.independentlyVerifiedCount,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "proposition-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusTotal: corpusItems.length,
        mainPropositionGrounded: mainPropGrounded,
        mainPropositionGroundedPercent: pct(mainPropGrounded, corpusItems.length),
        secondaryPropositionsTotal: secondaryPropTotal,
        completenessCounts,
        sampleHeldoutMeanings,
        humanVerifiedAccuracy: null,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "participant-role-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusTotal: corpusItems.length,
        speakerDetected,
        addresseeDetected,
        actorCount,
        objectCount,
        recipientCount,
        instrumentCount,
        locationCount,
        humanVerifiedAccuracy: null,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "context-resolution-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusTotal: corpusItems.length,
        shlokasDependingOnSargaContext: dependsOnContextCount,
        pronounsTotal,
        pronounsResolvedUnambiguous: pronounsResolved,
        pronounsAmbiguousMultipleCandidates: pronounsAmbiguous,
        pronounsUnresolved,
        humanVerifiedAccuracy: null,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "semantic-error-queue.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusErrorCategoryCounts: errorCategoryCounts,
        heldout210WithAmbiguitiesCount: prioritizedHeldoutErrors.length,
        prioritizedHeldoutQueue: prioritizedHeldoutErrors
          .sort((a, b) => b.ambiguities.length - a.ambiguities.length)
          .slice(0, 60),
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "human-reference-evaluation.json"),
    JSON.stringify(
      {
        generatedAt: now,
        trustedIndependentlyVerifiedCount: goldStatus.independentlyVerifiedCount,
        excludedFromGold: goldStatus.excludedCounts,
        coverageVsAccuracyNote: "Coverage numbers above measure structural proposition/role extraction only and are NOT human-verified semantic accuracy.",
        humanVerifiedMetrics: {
          propositionAccuracy: null,
          participantRoleAccuracy: null,
          semanticRelationshipAccuracy: null,
          contextResolutionAccuracy: null,
          completeMeaningAccuracy: null,
        },
        originalKandaSha256Verified: hashesUnchanged,
        originalKandaSha256: finalHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  const md = `# Stage 10 — Deep Sanskrit Semantic Meaning Understanding

**Generated:** ${now}  
**Canonical Corpus Processed:** ${corpusItems.length} shlokas (Train: ${splitStats.train}, Validation: ${splitStats.validation}, Test: ${splitStats.test})  
**Original 7 Kanda SHA-256 Unchanged:** \`${hashesUnchanged}\`

---

## 1. What the Machine Can Analyse & Reconstruct (Structural Coverage — NOT Accuracy)
- **Grounded Main Propositions:** ${mainPropGrounded} / ${corpusItems.length} (${pct(mainPropGrounded, corpusItems.length)}%)
- **Secondary Propositions Extracted:** ${secondaryPropTotal}
- **Completeness Breakdown:**
  - \`STRUCTURALLY_COMPLETE\`: ${completenessCounts.STRUCTURALLY_COMPLETE} (${pct(completenessCounts.STRUCTURALLY_COMPLETE, corpusItems.length)}%)
  - \`PARTIAL_PROPOSITION\`: ${completenessCounts.PARTIAL_PROPOSITION} (${pct(completenessCounts.PARTIAL_PROPOSITION, corpusItems.length)}%)
  - \`INSUFFICIENT_EVIDENCE\`: ${completenessCounts.INSUFFICIENT_EVIDENCE}
- **Participants & Context:** Actors = ${actorCount}, Objects = ${objectCount}, Recipients = ${recipientCount}, Instruments = ${instrumentCount}, Locations = ${locationCount}, Speaker Detected = ${speakerDetected}, Addressee Detected = ${addresseeDetected}
- **Sarga Context Pronouns:** Total = ${pronounsTotal}, Resolved Unambiguous = ${pronounsResolved}, Ambiguous = ${pronounsAmbiguous}, Unresolved = ${pronounsUnresolved}

## 2. What Has NOT Been Validated
- **INDEPENDENTLY_VERIFIED Human Gold References:** \`${goldStatus.independentlyVerifiedCount}\` (all ${goldStatus.totalInReviewQueue} Stage 7 records remain \`PENDING\`).
- **Human-Verified Semantic Accuracy:** \`null\` across all 5 evaluation dimensions. Semantic accuracy is **not** claimed until real Sanskrit experts submit independent approvals.
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage10-final-summary.md"), md, "utf-8");

  console.log(
    `Stage 10 Complete: Corpus=${corpusItems.length} | GroundedMainProp=${pct(mainPropGrounded, corpusItems.length)}% | StructComplete=${completenessCounts.STRUCTURALLY_COMPLETE} | Gold=${goldStatus.independentlyVerifiedCount} | HashesOK=${hashesUnchanged}`
  );
}

main();
