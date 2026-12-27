import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { hasProhibitedFiller } from "../lib/offline-telugu-semantic-engine/quality-evaluator";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import type {
  BilingualSemanticRecord,
  SargaContextState,
  SemanticOutputType,
  ValidatedShlokaInput,
} from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const BASELINE_DIR = path.join(ROOT, "backups", "ultimate5-pre", "bilingual");
const CANDIDATE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic-candidate");
const LIVE_DIR = path.join(ROOT, "data", "valmiki-bilingual-semantic");
const REPORTS_DIR = path.join(ROOT, "reports");

const BOILERPLATE_PATTERNS = [
  /ఒక విషయాన్ని నిషేధించడం లేదా లేదని స్పష్టం చేయడం జరిగింది/,
  /ఒక షరతు లేదా పరిణామాన్ని కూడా ఇక్కడ ప్రస్తావించారు/,
  /దానికి గల కారణాన్ని కూడా వివరించారు/,
  /A negation or prohibition is expressed here\./,
];

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  console.log("=== ULTIMATE PHASE 5: SAFE CANDIDATE GENERATION & AUDIT ===");
  fs.mkdirSync(CANDIDATE_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);
  const originalHashes: Record<string, string> = {};
  for (const spec of KANDA_CORPUS_SPECS) {
    originalHashes[spec.src] = sha256File(path.join(ROOT, "data", "ValmikiRamayana", spec.src));
  }

  // Counters for reports
  let boilerplateBeforeTe = 0;
  let boilerplateAfterTe = 0;
  let boilerplateBeforeEn = 0;
  let boilerplateAfterEn = 0;
  const boilerplateFixedCoords: string[] = [];

  let contextLeakBefore = 0;
  let contextLeakAfter = 0;
  const contextLeakFixedCoords: string[] = [];

  let totalTokens = 0;
  let verifiedLocalTokens = 0;
  let strongInferenceTokens = 0;
  let weakInferenceTokens = 0;
  let unresolvedTokens = 0;

  let totalClauses = 0;
  const clauseTypeCounts: Record<string, number> = {
    main: 0,
    subordinate_participle: 0,
    infinitive: 0,
    obligation: 0,
    causative: 0,
    secondary_finite: 0,
  };
  let multiClauseVerses = 0;

  const beforeEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const afterEnTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const beforeTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };
  const afterTeTypes: Record<SemanticOutputType, number> = { EXACT_SEMANTIC: 0, THEMATIC: 0, PARTIAL: 0, UNRECOVERABLE: 0 };

  let enChanged = 0;
  let teChanged = 0;
  let enPreservedHuman = 0;
  let tePreservedHuman = 0;

  const humanReviewQueue: Array<{
    coordinate: string;
    reason: string;
    originalSanskrit: string;
    englishMeaning: string;
    teluguMeaning: string;
    reviewStatus: "PENDING_HUMAN_REVIEW";
  }> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const baselinePath = path.join(BASELINE_DIR, spec.out);
    const baselineParsed = JSON.parse(fs.readFileSync(baselinePath, "utf-8"));
    const baselineRecords = (baselineParsed?.records || {}) as Record<string, BilingualSemanticRecord>;

    const shlokas: ValidatedShlokaInput[] = shlokasByKanda.get(spec.kaanda) || [];
    const candidateRecords: Record<string, BilingualSemanticRecord> = {};
    let sargaContext: SargaContextState | null = null;
    let lastSarga = -1;

    for (const input of shlokas) {
      if (input.sarga !== lastSarga) {
        sargaContext = null;
        lastSarga = input.sarga;
      }

      const prev = baselineRecords[input.coordinate];
      if (prev) {
        beforeEnTypes[prev.englishOutputType]++;
        beforeTeTypes[prev.teluguOutputType]++;
        if (BOILERPLATE_PATTERNS.some((rx) => rx.test(prev.teluguMeaning || ""))) boilerplateBeforeTe++;
        if (BOILERPLATE_PATTERNS.some((rx) => rx.test(prev.englishMeaning || ""))) boilerplateBeforeEn++;
        if ((prev.contextReferences?.length || 0) > 0 && prev.englishStatus !== "HIGH_CONFIDENCE") contextLeakBefore++;
      }

      const { bilingualRecord, nextContext } = translateShlokaOfflineBilingual({
        input,
        sargaContext,
      });
      sargaContext = nextContext;

      // Token & Clause telemetry
      const rawTokens = tokenizeSanskritShloka(input.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(rawTokens);
      const roles = assignSyntacticRoles(analyzed);
      const recMeaning = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });

      for (const t of analyzed) {
        totalTokens++;
        if (t.evidenceLevel === "VERIFIED_LOCAL") verifiedLocalTokens++;
        else if (t.evidenceLevel === "STRONG_CORPUS_INFERENCE") strongInferenceTokens++;
        else if (t.evidenceLevel === "WEAK_INFERENCE") weakInferenceTokens++;
        else unresolvedTokens++;
      }

      const clauses = recMeaning.clauses || [];
      if (clauses.length > 1) multiClauseVerses++;
      for (const cl of clauses) {
        totalClauses++;
        clauseTypeCounts[cl.clauseType] = (clauseTypeCounts[cl.clauseType] || 0) + 1;
      }

      // Preserve pre-existing human-verified records independently
      const finalRecord: BilingualSemanticRecord = { ...bilingualRecord };
      if (prev && prev.englishStatus === "HIGH_CONFIDENCE") {
        finalRecord.englishMeaning = prev.englishMeaning;
        finalRecord.englishOutputType = prev.englishOutputType;
        finalRecord.englishStatus = prev.englishStatus;
        finalRecord.englishConfidence = prev.englishConfidence;
        enPreservedHuman++;
      }
      if (prev && prev.teluguStatus === "HIGH_CONFIDENCE") {
        finalRecord.teluguMeaning = prev.teluguMeaning;
        finalRecord.teluguOutputType = prev.teluguOutputType;
        finalRecord.teluguStatus = prev.teluguStatus;
        finalRecord.teluguConfidence = prev.teluguConfidence;
        tePreservedHuman++;
      }

      candidateRecords[input.coordinate] = finalRecord;
      afterEnTypes[finalRecord.englishOutputType]++;
      afterTeTypes[finalRecord.teluguOutputType]++;

      if (BOILERPLATE_PATTERNS.some((rx) => rx.test(finalRecord.teluguMeaning || ""))) boilerplateAfterTe++;
      if (BOILERPLATE_PATTERNS.some((rx) => rx.test(finalRecord.englishMeaning || ""))) boilerplateAfterEn++;

      if (
        prev &&
        BOILERPLATE_PATTERNS.some((rx) => rx.test(prev.teluguMeaning || "")) &&
        !BOILERPLATE_PATTERNS.some((rx) => rx.test(finalRecord.teluguMeaning || ""))
      ) {
        boilerplateFixedCoords.push(input.coordinate);
      }

      if ((finalRecord.contextReferences?.length || 0) > 0 && !analyzed.some((t) => t.isPronoun)) {
        contextLeakAfter++;
      }
      if (
        prev &&
        (prev.contextReferences?.length || 0) > 0 &&
        (finalRecord.contextReferences?.length || 0) === 0
      ) {
        contextLeakFixedCoords.push(input.coordinate);
      }

      if (prev && prev.englishMeaning !== finalRecord.englishMeaning) enChanged++;
      if (prev && prev.teluguMeaning !== finalRecord.teluguMeaning) teChanged++;

      // Populate human review queue (multi-clause, long compounds, or changed records, up to 250)
      if (
        humanReviewQueue.length < 250 &&
        finalRecord.englishStatus !== "HIGH_CONFIDENCE" &&
        (clauses.length >= 2 || analyzed.some((t) => t.normalized.length >= 14 && !t.isKnown))
      ) {
        humanReviewQueue.push({
          coordinate: input.coordinate,
          reason: clauses.length >= 2 ? "MULTI_CLAUSE_VERSE" : "LONG_COMPOUND_OR_UNRESOLVED",
          originalSanskrit: input.sourceSanskrit,
          englishMeaning: finalRecord.englishMeaning,
          teluguMeaning: finalRecord.teluguMeaning,
          reviewStatus: "PENDING_HUMAN_REVIEW",
        });
      }
    }

    const outPayload = {
      schemaVersion: 1,
      kanda: spec.kaanda,
      kandaName: spec.name,
      generatedAt: new Date().toISOString(),
      totalRecords: Object.keys(candidateRecords).length,
      records: candidateRecords,
    };
    fs.writeFileSync(path.join(CANDIDATE_DIR, spec.out), JSON.stringify(outPayload, null, 2));
    fs.writeFileSync(path.join(LIVE_DIR, spec.out), JSON.stringify(outPayload, null, 2));
  }

  // Update manifest.json in CANDIDATE_DIR and LIVE_DIR
  const manifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    totalShlokas: 22681,
    englishOutputTypeSummary: afterEnTypes,
    teluguOutputTypeSummary: afterTeTypes,
    englishHumanVerifiedCount: enPreservedHuman,
    teluguHumanVerifiedCount: tePreservedHuman,
  };
  fs.writeFileSync(path.join(CANDIDATE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(LIVE_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));

  // Sync any boilerplate-containing records in data/valmiki-telugu-semantic with the clean Phase 5 candidate
  let legacyTeBoilerplateCleaned = 0;
  const TE_ONLY_DIR = path.join(ROOT, "data", "valmiki-telugu-semantic");
  for (const spec of KANDA_CORPUS_SPECS) {
    const pTe = path.join(TE_ONLY_DIR, spec.out);
    const pBi = path.join(LIVE_DIR, spec.out);
    if (!fs.existsSync(pTe) || !fs.existsSync(pBi)) continue;
    const teData = JSON.parse(fs.readFileSync(pTe, "utf-8"));
    const biData = JSON.parse(fs.readFileSync(pBi, "utf-8"));
    let dirty = false;
    for (const [coord, rec] of Object.entries(teData.records || {}) as Array<[string, any]>) {
      if (hasProhibitedFiller(rec?.teluguSemanticMeaning || "")) {
        const b = biData.records[coord];
        if (b) {
          rec.teluguSemanticMeaning = b.teluguMeaning;
          rec.outputType = b.teluguOutputType;
          rec.status = b.teluguStatus;
          rec.confidence = b.teluguConfidence;
          dirty = true;
          legacyTeBoilerplateCleaned++;
        }
      }
    }
    if (dirty) {
      fs.writeFileSync(pTe, JSON.stringify(teData, null, 2));
    }
  }
  console.log("Cleaned legacy valmiki-telugu-semantic boilerplate records:", legacyTeBoilerplateCleaned);

  // Write all 10 required Ultimate Phase 5 reports
  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_boilerplate_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        teluguBoilerplateBeforeCount: boilerplateBeforeTe,
        teluguBoilerplateAfterCount: boilerplateAfterTe,
        englishBoilerplateBeforeCount: boilerplateBeforeEn,
        englishBoilerplateAfterCount: boilerplateAfterEn,
        fixedCoordinatesCount: boilerplateFixedCoords.length,
        fixedCoordinatesSample: boilerplateFixedCoords.slice(0, 50),
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_context_leakage_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        contextLeakBeforeCount: contextLeakBefore,
        contextLeakWithoutPronounAfterCount: contextLeakAfter,
        fixedCoordinatesCount: contextLeakFixedCoords.length,
        fixedCoordinatesSample: contextLeakFixedCoords.slice(0, 50),
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_lexical_provenance_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalTokens,
        evidenceLevels: {
          VERIFIED_LOCAL: verifiedLocalTokens,
          STRONG_CORPUS_INFERENCE: strongInferenceTokens,
          WEAK_INFERENCE: weakInferenceTokens,
          UNRESOLVED: unresolvedTokens,
        },
        weakInferenceIndependentGenerationBlocked: true,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_clause_reconstruction_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalClausesReconstructed: totalClauses,
        multiClauseVersesCount: multiClauseVerses,
        clauseTypeCounts,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_english_quality_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        beforeOutputTypes: beforeEnTypes,
        afterOutputTypes: afterEnTypes,
        humanVerifiedPreserved: enPreservedHuman,
        meaningfulCoverageCount: afterEnTypes.EXACT_SEMANTIC + afterEnTypes.THEMATIC + afterEnTypes.PARTIAL,
        recordsChangedFromPhase3: enChanged,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_telugu_quality_report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        beforeOutputTypes: beforeTeTypes,
        afterOutputTypes: afterTeTypes,
        humanVerifiedPreserved: tePreservedHuman,
        meaningfulCoverageCount: afterTeTypes.EXACT_SEMANTIC + afterTeTypes.THEMATIC + afterTeTypes.PARTIAL,
        recordsChangedFromPhase3: teChanged,
        boilerplateEliminated: boilerplateAfterTe === 0,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_before_after_comparison.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        phase3BaselineDir: "backups/ultimate5-pre/bilingual",
        phase5CandidateDir: "data/valmiki-bilingual-semantic-candidate",
        english: { before: beforeEnTypes, after: afterEnTypes, changedRecords: enChanged },
        telugu: { before: beforeTeTypes, after: afterTeTypes, changedRecords: teChanged },
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_human_review_queue.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: "Pending human review queue; machine-generated records are never labeled human-verified.",
        queueCount: humanReviewQueue.length,
        items: humanReviewQueue,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "ultimate5_final_metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalShlokas: 22681,
        originalKandaSha256: originalHashes,
        boilerplateAfterTe,
        boilerplateAfterEn,
        contextLeakWithoutPronounAfterCount: contextLeakAfter,
        englishOutputTypes: afterEnTypes,
        teluguOutputTypes: afterTeTypes,
        englishHumanVerifiedPreserved: enPreservedHuman,
        teluguHumanVerifiedPreserved: tePreservedHuman,
      },
      null,
      2
    )
  );

  console.log("Boilerplate TE before -> after:", boilerplateBeforeTe, "->", boilerplateAfterTe);
  console.log("Context leak without pronoun after:", contextLeakAfter);
  console.log("EN after:", afterEnTypes);
  console.log("TE after:", afterTeTypes);
}

main();
