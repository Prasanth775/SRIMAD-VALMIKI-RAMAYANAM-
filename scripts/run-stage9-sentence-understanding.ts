import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { getSargaGroupedSplit, type SargaSplit } from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";
import { createInitialSargaContext } from "../lib/offline-telugu-semantic-engine/stage4-contextual-engine";
import { understandSanskritShlokaUnified } from "../lib/offline-telugu-semantic-engine/stage5-unified-sanskrit-engine";
import { extractTrustedHumanGoldDataset, loadStage8Model } from "../lib/offline-telugu-semantic-engine/stage8-sanskrit-learning";
import {
  buildStage9SemanticRepresentation,
  type Stage9SemanticRepresentation,
} from "../lib/offline-telugu-semantic-engine/stage9-sentence-understanding";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "reports", "stage9-sentence-understanding");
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
  const predicateCounts = { finite_verb: 0, participial_predicate: 0, nominal_copular: 0, unresolved: 0 };
  const clauseCounts = { main: 0, quoted_iti: 0, participial: 0, secondary_finite: 0, conditional_relative: 0 };
  const agreementCounts = { matched: 0, mismatched: 0, indeterminate: 0 };

  let totalSubjects = 0;
  let totalObjects = 0;
  let totalNegated = 0;
  let totalConditional = 0;
  let totalRelCorrel = 0;
  let totalSimiles = 0;
  let totalCompounds = 0;
  let totalSandhiSplits = 0;
  let totalAnvayaCertain = 0;
  let totalAnvayaUncertain = 0;

  // Held-out 210 metrics
  const heldoutPredCounts = { finite_verb: 0, participial_predicate: 0, nominal_copular: 0, unresolved: 0 };
  let heldoutSubjects = 0;
  let heldoutAnvayaUncertain = 0;
  let heldoutClauses = 0;
  const sampleRepresentations: Stage9SemanticRepresentation[] = [];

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

    const { semantic } = buildStage9SemanticRepresentation({
      understanding,
      split,
      model,
      goldRecords: goldStatus.goldRecords,
    });

    predicateCounts[semantic.actionsAndStates.mainPredicate.predicateType]++;
    agreementCounts[semantic.actionsAndStates.subjectPredicateAgreement]++;
    if (semantic.participants.agentOrSubject.token) totalSubjects++;
    if (semantic.participants.object.token) totalObjects++;
    if (semantic.negationAndConditions.negated) totalNegated++;
    if (semantic.negationAndConditions.hasCondition) totalConditional++;
    if (semantic.negationAndConditions.hasRelativeCorrelative) totalRelCorrel++;
    totalSimiles += semantic.modifiersAndRelationships.similes.length;
    totalCompounds += semantic.modifiersAndRelationships.compounds.length;
    totalSandhiSplits += semantic.modifiersAndRelationships.sandhiSplits.length;
    if (semantic.anvaya.uncertain) totalAnvayaUncertain++;
    else totalAnvayaCertain++;

    for (const c of semantic.clauses) {
      clauseCounts[c.clauseType]++;
    }

    if (heldout210Coords.has(item.coordinate)) {
      heldoutPredCounts[semantic.actionsAndStates.mainPredicate.predicateType]++;
      if (semantic.participants.agentOrSubject.token) heldoutSubjects++;
      if (semantic.anvaya.uncertain) heldoutAnvayaUncertain++;
      heldoutClauses += semantic.clauses.length;
      if (sampleRepresentations.length < 25) {
        sampleRepresentations.push(semantic);
      }
    }
  }

  const finalHashes = getKandaHashes();
  const hashesUnchanged = JSON.stringify(initialHashes) === JSON.stringify(finalHashes);
  const now = new Date().toISOString();
  const pct = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);

  fs.writeFileSync(
    path.join(OUT_DIR, "sentence-understanding-baseline.json"),
    JSON.stringify(
      {
        generatedAt: now,
        totalCanonicalShlokas: corpusItems.length,
        splits: splitStats,
        heldout210Size: heldout210Coords.size,
        humanVerifiedReferencesAvailable: goldStatus.independentlyVerifiedCount,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "predicate-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusTotal: corpusItems.length,
        corpusPredicates: predicateCounts,
        corpusPredicateResolvedPercent: pct(corpusItems.length - predicateCounts.unresolved, corpusItems.length),
        subjectPredicateAgreement: agreementCounts,
        heldout210Predicates: heldoutPredCounts,
        heldout210SubjectsIdentified: heldoutSubjects,
        humanVerifiedAccuracy: null,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "clause-analysis.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusClauseCounts: clauseCounts,
        negatedShlokas: totalNegated,
        conditionalShlokas: totalConditional,
        relativeCorrelativeShlokas: totalRelCorrel,
        similesDetected: totalSimiles,
        compoundsDetected: totalCompounds,
        sandhiSplitsDetected: totalSandhiSplits,
        heldout210TotalClauses: heldoutClauses,
        humanVerifiedAccuracy: null,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "anvaya-evaluation.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusTotal: corpusItems.length,
        anvayaCertain: totalAnvayaCertain,
        anvayaUncertain: totalAnvayaUncertain,
        anvayaCertainPercent: pct(totalAnvayaCertain, corpusItems.length),
        heldout210UncertainAnvaya: heldoutAnvayaUncertain,
        humanVerifiedAccuracy: null,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(OUT_DIR, "semantic-representation.json"),
    JSON.stringify(
      {
        generatedAt: now,
        corpusRepresentationsBuilt: corpusItems.length,
        participantsSummary: { subjects: totalSubjects, objects: totalObjects },
        sampleHeldoutRepresentationsCount: sampleRepresentations.length,
        sampleHeldoutRepresentations: sampleRepresentations,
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
        metrics: {
          predicateIdentificationAccuracy: null,
          subjectPredicateAccuracy: null,
          karakaRelationshipAccuracy: null,
          clauseBoundaryAccuracy: null,
          anvayaAccuracy: null,
          negationAndConditionAccuracy: null,
          completeSentenceInterpretationAccuracy: null,
        },
        note: "0 INDEPENDENTLY_VERIFIED human references exist yet. Coverage and model predictions are reported separately; human-verified accuracy is null.",
        originalKandaSha256Verified: hashesUnchanged,
        originalKandaSha256: finalHashes,
      },
      null,
      2
    ),
    "utf-8"
  );

  const md = `# Stage 9 — Complete Sanskrit Sentence Understanding

**Generated:** ${now}  
**Canonical Corpus Processed:** ${corpusItems.length} shlokas (Train: ${splitStats.train}, Validation: ${splitStats.validation}, Test: ${splitStats.test})  
**Original 7 Kanda SHA-256 Unchanged:** \`${hashesUnchanged}\`

---

## 1. Corpus-Wide Sentence & Predicate Coverage (Model / Rule Coverage — NOT Human Gold Accuracy)
- **Predicates Classified:** Finite Verbs = ${predicateCounts.finite_verb}, Participial Predicates = ${predicateCounts.participial_predicate}, Nominal Copular = ${predicateCounts.nominal_copular}, Unresolved = ${predicateCounts.unresolved} (**${pct(corpusItems.length - predicateCounts.unresolved, corpusItems.length)}%** predicate coverage)
- **Subjects Identified:** ${totalSubjects} / ${corpusItems.length} (${pct(totalSubjects, corpusItems.length)}%)
- **Objects Identified:** ${totalObjects} / ${corpusItems.length} (${pct(totalObjects, corpusItems.length)}%)
- **Clauses Detected:** Main = ${clauseCounts.main}, Quoted \`इति\` = ${clauseCounts.quoted_iti}, Participial = ${clauseCounts.participial}, Secondary Finite = ${clauseCounts.secondary_finite}, Conditional/Relative = ${clauseCounts.conditional_relative}
- **Negation / Conditions / Relatives:** Negated = ${totalNegated}, Conditional = ${totalConditional}, Relative-Correlative = ${totalRelCorrel}, Similes = ${totalSimiles}
- **Anvaya Certainty:** Certain = ${totalAnvayaCertain} (${pct(totalAnvayaCertain, corpusItems.length)}%), Uncertain = ${totalAnvayaUncertain}

## 2. Human-Verified Accuracy Status
- **INDEPENDENTLY_VERIFIED Gold References:** \`${goldStatus.independentlyVerifiedCount}\` (all ${goldStatus.totalInReviewQueue} Stage 7 records remain \`PENDING\`).
- **Human-Verified Accuracy:** \`null\` across all 7 sentence-understanding dimensions. Complete Sanskrit understanding is **not** claimed without independent human evidence.
`;
  fs.writeFileSync(path.join(OUT_DIR, "stage9-final-summary.md"), md, "utf-8");

  console.log(
    `Stage 9 Complete: Corpus=${corpusItems.length} | PredicateResolved=${pct(corpusItems.length - predicateCounts.unresolved, corpusItems.length)}% | Gold=${goldStatus.independentlyVerifiedCount} | HashesOK=${hashesUnchanged}`
  );
}

main();
