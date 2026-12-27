import fs from "node:fs";
import path from "node:path";
import {
  analyzeEnglishLayer1,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  runEngine10AdjacentSargaContinuity,
  runEngine1EnglishSemantic,
  runEngine4TranslationMemory,
  runEngine5MultiShlokaContext,
  runEngine6TeluguComposition,
  runEngine7CrossKandaSearch,
  runEngine7CrossValidation,
  runEngine8AdaptiveFusion,
  runEngine9MissingKnowledgeDiscovery,
  runPipelineASanskrit36,
  runPipelineBNarrative36,
  sanskritTokenSimilarity,
  type Layer1EnglishAnalysis,
  type Mission47MatchCategory,
} from "../lib/corpus/mission52-triple-layer-36-engines";
import { normalizeSanskritSandhiAware } from "./mission32-meaning-intelligence";

const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");
const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const VOCAB_PATH = path.join(process.cwd(), "data", "knowledge-base", "mission35-sanskrit-telugu-vocab.json");

export function runMission52ThirtySixEngines() {
  const startTime = Date.now();
  const authoring = JSON.parse(fs.readFileSync(AUTHORING_PATH, "utf8")) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    totalQueued: number;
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

  const oldMatched = authoring.totalRecords;
  const oldPending = queueDoc.queue.length;
  const oldByMatchType = { ...authoring.summary.byMatchType };

  const skTeVocab = new Map<string, string>();
  if (fs.existsSync(VOCAB_PATH)) {
    const vDoc = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8")) as { entries?: Record<string, any> };
    for (const [k, v] of Object.entries(vDoc.entries || {})) {
      if (v?.telugu) skTeVocab.set(k, String(v.telugu));
    }
  }

  // Build Shared Grounded Indexes
  const exactEnMap = new Map<string, { coordinate: string; te: string; matchType: string; verified: boolean; l1: Layer1EnglishAnalysis }>();
  const semanticPool: Array<{
    coordinate: string;
    kanda: number;
    sarga: number;
    shloka: number;
    te: string;
    matchType: string;
    verified: boolean;
    l1: Layer1EnglishAnalysis;
    skNorm: string;
  }> = [];
  const tokenToPool = new Map<string, number[]>();
  const skTokenToPool = new Map<string, number[]>();
  const bySargaRecords = new Map<string, Array<{ shloka: number; rec: any; l1: Layer1EnglishAnalysis }>>();
  const lastMaleBySarga = new Map<string, string>();
  const lastFemaleBySarga = new Map<string, string>();

  for (const r of Object.values(authoring.records)) {
    const en = (r.englishExplanation || "").trim();
    const te = (r.teluguMeaning || "").trim();
    if (!en || !te || en === te || !/[\u0C00-\u0C7F]/.test(te) || te.length < 20) continue;

    const l1 = analyzeEnglishLayer1(en);
    const ks = `${r.kanda}.${r.sarga}`;
    for (const c of l1.characters) {
      if (FEMALE_CHARACTERS.has(c)) lastFemaleBySarga.set(ks, c);
      else lastMaleBySarga.set(ks, c);
    }

    if (r.matchType !== "PARTIAL") {
      const list = bySargaRecords.get(ks) || [];
      list.push({ shloka: r.shloka, rec: r, l1 });
      bySargaRecords.set(ks, list);
    }

    if (r.matchType === "THEMATIC" || r.matchType === "PARTIAL") continue;
    const skNorm = normalizeSanskritSandhiAware(r.uploadedSanskrit || "");
    const verified = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";
    const entry = {
      coordinate: r.coordinate,
      kanda: r.kanda,
      sarga: r.sarga,
      shloka: r.shloka,
      te,
      matchType: r.matchType,
      verified,
      l1,
      skNorm,
    };

    if ((r.matchType === "EXACT" || r.matchType === "SEMANTIC") && l1.paraphraseKey.length >= 12) {
      const prev = exactEnMap.get(l1.paraphraseKey);
      if (!prev || (verified && !prev.verified)) exactEnMap.set(l1.paraphraseKey, entry);
    }
    if (l1.contentTokens.length >= 3) {
      const idx = semanticPool.length;
      semanticPool.push(entry);
      for (const t of l1.contentTokens) {
        const arr = tokenToPool.get(t) || [];
        arr.push(idx);
        tokenToPool.set(t, arr);
      }
      for (const st of skNorm.split(/\s+/).filter((w) => w.length >= 3)) {
        const arr = skTokenToPool.get(st) || [];
        arr.push(idx);
        skTokenToPool.set(st, arr);
      }
    }
  }

  const sargaIncidents = new Map<
    string,
    Array<{ id: string; refCoord: string; te: string; tokens: Set<string>; characters: string[] }>
  >();

  const teAuthPath = path.join(process.cwd(), "data", "translations", "te_authoring.json");
  if (fs.existsSync(teAuthPath)) {
    const teAuth = JSON.parse(fs.readFileSync(teAuthPath, "utf8")) as { incidents?: Record<string, any> };
    for (const [id, inc] of Object.entries(teAuth.incidents || {})) {
      const storyTe = (inc.completeStory?.te || "").trim();
      const storyEn = `${inc.incidentTitle?.en || ""} ${inc.shlokaMeaning?.en || ""} ${inc.completeStory?.en || ""}`;
      if (!storyTe || !storyEn) continue;
      const e6 = runEngine6TeluguComposition(storyTe.split(/(?<=[.।!?])\s+/).slice(0, 2).join(" "), storyEn, "THEMATIC", true);
      const l1 = analyzeEnglishLayer1(storyEn);
      const toks = new Set(l1.contentTokens);
      for (const ref of Array.isArray(inc.exactShlokaReferences) ? inc.exactShlokaReferences : []) {
        const parts = String(ref).split(".").map(Number);
        if (parts.length !== 3) continue;
        const ks = `${parts[0]}.${parts[1]}`;
        const list = sargaIncidents.get(ks) || [];
        list.push({ id, refCoord: ref, te: e6.polishedTelugu, tokens: toks, characters: l1.characters });
        sargaIncidents.set(ks, list);
      }
    }
  }

  const dailyPath = path.join(process.cwd(), "data", "translations", "daily_365_life_lessons_te.json");
  if (fs.existsSync(dailyPath)) {
    const daily = JSON.parse(fs.readFileSync(dailyPath, "utf8")) as { entries?: Record<string, any> };
    for (const e of Object.values(daily.entries || {})) {
      if (e.reviewStatus !== "approved" || !e.coordinate || !e.teLifeLesson?.trim() || !e.enLifeLesson?.trim()) continue;
      const parts = String(e.coordinate).split(".").map(Number);
      if (parts.length !== 3) continue;
      const l1 = analyzeEnglishLayer1(e.enLifeLesson);
      const ks = `${parts[0]}.${parts[1]}`;
      const list = sargaIncidents.get(ks) || [];
      list.push({
        id: e.entryId,
        refCoord: e.coordinate,
        te: e.teLifeLesson.trim(),
        tokens: new Set(l1.contentTokens),
        characters: l1.characters,
      });
      sargaIncidents.set(ks, list);
    }
  }

  // Classify 1,322 Pending Records into Queues A-E and run Triple-Pipeline Analysis
  const queueBuckets: Record<string, number> = {
    A_MISSING_CHARACTER: 0,
    B_MISSING_VERB_ACTION: 0,
    C_INSUFFICIENT_LOCAL_EVIDENCE: 0,
    D_MISSING_INCIDENT_CONTEXT: 0,
    E_SHORT_COLOPHON_ONLY: 0,
  };

  let charRecoveriesUnlocked = 0;
  let verbRecoveriesUnlocked = 0;
  let sanskritNamesDetected = 0;
  let sanskritVerbsDetected = 0;

  const recovered: Array<any> = [];
  const remainingGaps: Array<any> = [];
  const gapCounts: Record<string, number> = {};
  const newCounts: Record<Exclude<Mission47MatchCategory, "PENDING">, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    STRONG_PARTIAL: 0,
    THEMATIC: 0,
    PARTIAL: 0,
  };
  const kandaRecovery: Record<number, { kanda: number; kandaName: string; recovered: number; pendingBefore: number }> = {};

  for (const item of queueDoc.queue) {
    if (!kandaRecovery[item.kanda]) {
      kandaRecovery[item.kanda] = { kanda: item.kanda, kandaName: item.kandaName, recovered: 0, pendingBefore: 0 };
    }
    kandaRecovery[item.kanda].pendingBefore++;

    // PIPELINE C (initial English analysis)
    const e1 = runEngine1EnglishSemantic(item.englishExplanation);
    const ks = `${item.kanda}.${item.sarga}`;
    for (const c of e1.characters) {
      if (FEMALE_CHARACTERS.has(c)) lastFemaleBySarga.set(ks, c);
      else lastMaleBySarga.set(ks, c);
    }

    // PIPELINE A (Sanskrit 12 engines)
    const skNorm = normalizeSanskritSandhiAware(item.uploadedSanskrit);
    const pipeA = runPipelineASanskrit36(item.uploadedSanskrit, skNorm, skTeVocab);
    if (pipeA.sanskritNames.length > 0) sanskritNamesDetected++;
    if (pipeA.sanskritVerbs.length > 0) sanskritVerbsDetected++;

    // PIPELINE B (Narrative 12 engines)
    const pipeB = runPipelineBNarrative36(
      item.kanda,
      item.sarga,
      item.shloka,
      e1,
      pipeA,
      lastMaleBySarga.get(ks),
      lastFemaleBySarga.get(ks)
    );

    const hasSargaCtx = (bySargaRecords.get(ks)?.length || 0) > 0 || (sargaIncidents.get(ks)?.length || 0) > 0;
    const preGap = runEngine9MissingKnowledgeDiscovery(e1, pipeB.e3, hasSargaCtx);
    if (e1.characters.length === 0) queueBuckets.A_MISSING_CHARACTER++;
    else if (e1.actions.length === 0) queueBuckets.B_MISSING_VERB_ACTION++;
    else if (preGap === "SHORT_OR_COLOPHON_ONLY") queueBuckets.E_SHORT_COLOPHON_ONLY++;
    else if (preGap === "MISSING_INCIDENT_CONTEXT") queueBuckets.D_MISSING_INCIDENT_CONTEXT++;
    else queueBuckets.C_INSUFFICIENT_LOCAL_EVIDENCE++;

    // Skip pure colophon-only verses
    if (e1.contentTokens.length <= 2 && /end of the .*? sarga/i.test(item.englishExplanation)) {
      gapCounts.SHORT_OR_COLOPHON_ONLY = (gapCounts.SHORT_OR_COLOPHON_ONLY || 0) + 1;
      remainingGaps.push({ coordinate: item.coordinate, gapType: "SHORT_OR_COLOPHON_ONLY", english: item.englishExplanation });
      continue;
    }

    // Enhance e1 with corroborated actions from Pipeline A & B
    const enrichedE1 = { ...e1, actions: pipeB.corroboratedActions };
    const fusionCandidates: Parameters<typeof runEngine8AdaptiveFusion>[0] = [];

    // Round 1-6 Candidate Generation
    const e4 = runEngine4TranslationMemory(enrichedE1, exactEnMap, semanticPool, tokenToPool);
    if (e4) {
      const e6 = runEngine6TeluguComposition(e4.teluguMeaning, item.englishExplanation, e4.matchCategory, e4.sourceVerified);
      const srcRec = authoring.records[e4.sourceCoordinates[0]];
      const val = runEngine7CrossValidation(enrichedE1, pipeA.e2, pipeB.e3, srcRec ? analyzeEnglishLayer1(srcRec.englishExplanation || "") : null, e4.matchCategory, e6);
      fusionCandidates.push({
        engineId: e4.engineId,
        provenanceDataset: e4.provenanceDataset,
        matchCategory: e4.matchCategory,
        teluguMeaning: e4.teluguMeaning,
        sourceCoordinates: e4.sourceCoordinates,
        englishSim: e4.englishSim,
        propCov: e4.matchCategory === "EXACT" ? 1.0 : e4.matchCategory === "SEMANTIC" ? 0.92 : e4.matchCategory === "STRONG_PARTIAL" ? 0.78 : 0.52,
        sourceVerified: e4.sourceVerified,
        validation: val,
        e6,
        reason: e4.reason,
      });
    }

    const e5 = runEngine5MultiShlokaContext(
      item.kanda,
      item.sarga,
      item.shloka,
      enrichedE1,
      pipeB.e3,
      bySargaRecords.get(ks) || [],
      sargaIncidents.get(ks) || []
    );
    if (e5) {
      const e6 = runEngine6TeluguComposition(e5.teluguMeaning, item.englishExplanation, "THEMATIC", e5.sourceVerified);
      const srcRec = authoring.records[e5.sourceCoordinates[0]];
      const val = runEngine7CrossValidation(enrichedE1, pipeA.e2, pipeB.e3, srcRec ? analyzeEnglishLayer1(srcRec.englishExplanation || "") : null, "THEMATIC", e6);
      fusionCandidates.push({
        engineId: e5.engineId,
        provenanceDataset: e5.provenanceDataset,
        matchCategory: "THEMATIC",
        teluguMeaning: e5.teluguMeaning,
        sourceCoordinates: e5.sourceCoordinates,
        englishSim: e5.englishSim,
        propCov: e5.propositionOwnershipScore,
        sourceVerified: e5.sourceVerified,
        validation: val,
        e6,
        reason: e5.reason,
      });
    }

    const ck = runEngine7CrossKandaSearch(item.kanda, enrichedE1, pipeB.e3, semanticPool, tokenToPool);
    if (ck) {
      const e6 = runEngine6TeluguComposition(ck.te, item.englishExplanation, ck.matchCategory, ck.sourceVerified);
      const srcRec = authoring.records[ck.coordinate];
      const val = runEngine7CrossValidation(enrichedE1, pipeA.e2, pipeB.e3, srcRec ? analyzeEnglishLayer1(srcRec.englishExplanation || "") : null, ck.matchCategory, e6);
      fusionCandidates.push({
        engineId: "ENGINE_28_CROSS_KANDA",
        provenanceDataset: `CK:${ck.coordinate}`,
        matchCategory: ck.matchCategory,
        teluguMeaning: ck.te,
        sourceCoordinates: [ck.coordinate],
        englishSim: ck.sim,
        propCov: ck.matchCategory === "PARTIAL" ? 0.54 : 0.6,
        sourceVerified: ck.sourceVerified,
        validation: val,
        e6,
        reason: ck.reason,
      });
    }

    const adj = runEngine10AdjacentSargaContinuity(item.kanda, item.sarga, item.shloka, enrichedE1, pipeB.e3, bySargaRecords);
    if (adj) {
      const e6 = runEngine6TeluguComposition(adj.te, item.englishExplanation, "THEMATIC", false);
      const srcRec = authoring.records[adj.coordinate];
      const val = runEngine7CrossValidation(enrichedE1, pipeA.e2, pipeB.e3, srcRec ? analyzeEnglishLayer1(srcRec.englishExplanation || "") : null, "THEMATIC", e6);
      fusionCandidates.push({
        engineId: "ENGINE_20_SARGA_CONTINUITY",
        provenanceDataset: `CONT:${adj.coordinate}`,
        matchCategory: "THEMATIC",
        teluguMeaning: adj.te,
        sourceCoordinates: [adj.coordinate],
        englishSim: adj.sim,
        propCov: 0.58,
        sourceVerified: false,
        validation: val,
        e6,
        reason: adj.reason,
      });
    }

    const decision = runEngine8AdaptiveFusion(fusionCandidates);
    if (decision.accepted && decision.teluguMeaning && decision.confidence && decision.matchCategory !== "PENDING") {
      if (e1.characters.length === 0 && pipeB.corroboratedCharacters.length > 0) charRecoveriesUnlocked++;
      if (e1.actions.length === 0 && pipeB.corroboratedActions.length > 0) verbRecoveriesUnlocked++;

      newCounts[decision.matchCategory]++;
      kandaRecovery[item.kanda].recovered++;
      recovered.push({
        coordinate: item.coordinate,
        kanda: item.kanda,
        kandaName: item.kandaName,
        sarga: item.sarga,
        shloka: item.shloka,
        englishExplanation: item.englishExplanation,
        proposedTelugu: decision.teluguMeaning,
        matchCategory: decision.matchCategory,
        corroboratedCharacters: pipeB.corroboratedCharacters,
        corroboratedActions: pipeB.corroboratedActions,
        sourceCoordinates: decision.sourceCoordinates,
        engineContributions: decision.engineContributions,
        confidenceScore: decision.confidence.overall,
        fusedScore: decision.fusedScore,
        humanVerified: false,
      });
    } else {
      const gapType = runEngine9MissingKnowledgeDiscovery(enrichedE1, pipeB.e3, hasSargaCtx);
      gapCounts[gapType] = (gapCounts[gapType] || 0) + 1;
      if (remainingGaps.length < 150) {
        remainingGaps.push({ coordinate: item.coordinate, gapType, english: item.englishExplanation });
      }
    }
  }

  // PART 5: Re-Audit ALL 21,969 Existing Records
  let auditTotal = 0;
  let auditPassed = 0;
  const auditByCategory: Record<string, { total: number; passed: number; quarantined: number }> = {};
  const proposedUpgrades: Array<any> = [];
  const quarantineRecords: Array<any> = [];

  for (const r of Object.values(authoring.records)) {
    auditTotal++;
    const mt = r.matchType || "UNKNOWN";
    if (!auditByCategory[mt]) auditByCategory[mt] = { total: 0, passed: 0, quarantined: 0 };
    auditByCategory[mt].total++;

    const te = (r.teluguMeaning || "").trim();
    const en = (r.englishExplanation || "").trim();
    const e6 = runEngine6TeluguComposition(te, en, mt, Boolean(r.provenance?.humanVerified));
    if (!e6.passesQuality) {
      auditByCategory[mt].quarantined++;
      quarantineRecords.push({
        coordinate: r.coordinate,
        matchType: mt,
        reason: e6.hasUntranslatedEnglish ? "Untranslated English phrase" : "Invalid or empty Telugu",
      });
      continue;
    }

    if (mt === "THEMATIC" && !r.provenance?.humanVerified && r.sourceCoordinate) {
      const srcRec = authoring.records[String(r.sourceCoordinate)];
      if (srcRec?.englishExplanation) {
        const l1 = analyzeEnglishLayer1(en);
        const srcL1 = analyzeEnglishLayer1(srcRec.englishExplanation);
        const conflict =
          l1.characters.length > 0 &&
          srcL1.characters.length > 0 &&
          !areCharactersRelated(l1.characters, srcL1.characters);
        const overlap = l1.contentTokens.filter((t) => srcL1.contentTokens.includes(t)).length;
        if (conflict && overlap === 0) {
          auditByCategory[mt].quarantined++;
          quarantineRecords.push({
            coordinate: r.coordinate,
            matchType: mt,
            reason: `Weak character/topic link to ${r.sourceCoordinate}`,
          });
          continue;
        }
      }
    }

    if ((mt === "THEMATIC" || mt === "PARTIAL") && proposedUpgrades.length < 150) {
      const e1 = runEngine1EnglishSemantic(en);
      const tmHit = runEngine4TranslationMemory(e1, exactEnMap, semanticPool, tokenToPool);
      if (tmHit && (tmHit.matchCategory === "SEMANTIC" || tmHit.matchCategory === "STRONG_PARTIAL") && tmHit.englishSim >= 0.55) {
        proposedUpgrades.push({
          coordinate: r.coordinate,
          currentMatchType: mt,
          proposedMatchType: tmHit.matchCategory,
          sourceCoordinate: tmHit.sourceCoordinates[0],
          englishSim: Number(tmHit.englishSim.toFixed(3)),
          proposedTelugu: tmHit.teluguMeaning,
          humanVerified: false,
        });
      }
    }

    auditByCategory[mt].passed++;
    auditPassed++;
  }

  const elapsedMs = Date.now() - startTime;
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

  // Integrate recovered records
  const recoveredSet = new Set<string>();
  for (const r of recovered) {
    recoveredSet.add(r.coordinate);
    const qItem = queueDoc.queue.find((q) => q.coordinate === r.coordinate)!;
    authoring.records[r.coordinate] = {
      coordinate: r.coordinate,
      kanda: r.kanda,
      kandaName: r.kandaName,
      sarga: r.sarga,
      shloka: r.shloka,
      uploadedSanskrit: qItem.uploadedSanskrit,
      englishTranslation: "",
      englishExplanation: r.englishExplanation,
      teluguTranslation: null,
      teluguExplanation: r.proposedTelugu,
      teluguMeaning: r.proposedTelugu,
      matchType: r.matchCategory,
      sourceCoordinate: r.sourceCoordinates[0],
      sourceSanskritCorrespondence: r.corroboratedCharacters.length > 0,
      explanationEvidence: `36-Engine Fusion | Sources: ${r.sourceCoordinates.join(", ")}`,
      contextUsed: r.engineContributions.join("+"),
      conversionStatus: `MISSION52_${r.matchCategory}`,
      reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      partialCoverageNote:
        r.matchCategory === "THEMATIC"
          ? "Thematic incident/multi-shloka Telugu context (not a literal translation of this individual shloka)."
          : r.matchCategory === "STRONG_PARTIAL" || r.matchCategory === "PARTIAL"
            ? `${r.matchCategory} Telugu coverage from Mission 52 36-engine fusion.`
            : null,
      provenance: {
        uploadedSource: `te_shloka_authoring_queue#${r.coordinate}`,
        authoringMethod: "mission52_triple_layer_36_engine",
        sourceDataset: `source:${r.sourceCoordinates.join(",")}`,
        humanVerified: false,
      },
    };

    const shardPath = path.join(SARGA_INDEX_DIR, `${r.kanda}_${r.sarga}.json`);
    const shard = fs.existsSync(shardPath) ? JSON.parse(fs.readFileSync(shardPath, "utf8")) : [];
    if (!shard.some((x: any) => x.coordinate === r.coordinate)) {
      shard.push({
        coordinate: r.coordinate,
        shloka: r.shloka,
        normalizedSanskrit: normalizeSanskritSandhiAware(qItem.uploadedSanskrit),
        teluguTranslation: null,
        teluguExplanation: r.proposedTelugu,
        provenance: `source:${r.sourceCoordinates[0]}`,
        authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
        matchType: r.matchCategory,
        partialCoverageNote: authoring.records[r.coordinate].partialCoverageNote,
      });
      fs.writeFileSync(shardPath, JSON.stringify(shard), "utf8");
    }
  }

  const byMatchType: Record<string, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    THEMATIC: 0,
    STRONG_PARTIAL: 0,
    PARTIAL: 0,
    PENDING: 0,
  };
  let humanVerifiedCount = 0;
  let machineAssistedCount = 0;
  for (const r of Object.values(authoring.records)) {
    byMatchType[r.matchType] = (byMatchType[r.matchType] || 0) + 1;
    if (r.provenance?.humanVerified || r.authoringStatus === "VERIFIED") humanVerifiedCount++;
    else machineAssistedCount++;
  }
  const remainingQueue = queueDoc.queue.filter((q) => !recoveredSet.has(q.coordinate));
  byMatchType.PENDING = remainingQueue.length;

  authoring.schemaVersion = 18;
  authoring.totalRecords = Object.keys(authoring.records).length;
  authoring.summary.byMatchType = byMatchType;
  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

  const kandaBatchCounts: Record<number, { kandaNumber: number; kandaName: string; queued: number; batchesOf50: number }> = {};
  const kandaRunningIdx: Record<number, number> = {};
  const updatedQueue = remainingQueue.map((q, idx) => {
    const kIdx = kandaRunningIdx[q.kanda] || 0;
    kandaRunningIdx[q.kanda] = kIdx + 1;
    if (!kandaBatchCounts[q.kanda]) {
      kandaBatchCounts[q.kanda] = { kandaNumber: q.kanda, kandaName: q.kandaName, queued: 0, batchesOf50: 0 };
    }
    kandaBatchCounts[q.kanda].queued++;
    kandaBatchCounts[q.kanda].batchesOf50 = Math.ceil(kandaBatchCounts[q.kanda].queued / 50);
    return { ...q, batchNumber: Math.floor(idx / 50) + 1, kandaBatchNumber: Math.floor(kIdx / 50) + 1 };
  });
  const kandaBatches = Object.values(kandaBatchCounts).sort((a, b) => a.kandaNumber - b.kandaNumber);
  fs.writeFileSync(
    QUEUE_PATH,
    JSON.stringify(
      {
        schemaVersion: 14,
        totalQueued: updatedQueue.length,
        batchSize: 50,
        totalGlobalBatches: Math.ceil(updatedQueue.length / 50),
        totalKandaBatches: kandaBatches.reduce((a, b) => a + b.batchesOf50, 0),
        kandaBatches,
        queue: updatedQueue,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Write all Mission 52 JSON deliverables
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-layer1-sanskrit-report.json"),
    JSON.stringify({ engines: "1-12", processed: oldPending, sanskritNamesDetected, sanskritVerbsDetected }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-layer2-narrative-report.json"),
    JSON.stringify({ engines: "13-24", processed: oldPending, queueBuckets, charRecoveriesUnlocked, verbRecoveriesUnlocked }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-layer3-telugu-report.json"),
    JSON.stringify({ engines: "25-36", newlyRecovered: recovered.length, newCounts, humanVerifiedCount: 0 }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-character-recovery-report.json"),
    JSON.stringify({ targetQueueA: queueBuckets.A_MISSING_CHARACTER, charRecoveriesUnlocked, sanskritNamesDetected }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-verb-action-recovery-report.json"),
    JSON.stringify({ targetQueueB: queueBuckets.B_MISSING_VERB_ACTION, verbRecoveriesUnlocked, sanskritVerbsDetected }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-pending-recovery-results.json"),
    JSON.stringify(
      {
        newlyRecovered: recovered.length,
        newCounts,
        kandaRecovery: Object.values(kandaRecovery).sort((a, b) => a.kanda - b.kanda),
        samples: recovered.slice(0, 40),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-existing-quality-audit.json"),
    JSON.stringify({ auditTotal, auditPassed, quarantinedCount: quarantineRecords.length, auditByCategory }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-proposed-upgrades.json"),
    JSON.stringify({ totalProposed: proposedUpgrades.length, proposals: proposedUpgrades }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-evidence-gap-report.json"),
    JSON.stringify({ totalRemainingPending: remainingQueue.length, gapCounts, sampleGaps: remainingGaps }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-quarantine-report.json"),
    JSON.stringify({ totalQuarantined: quarantineRecords.length, records: quarantineRecords.slice(0, 100) }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-benchmark.json"),
    JSON.stringify(
      {
        estimationNote: "Automated quality estimates (no independent human-verified gold labels for newly recovered items).",
        evaluatedPending: oldPending,
        newlyRecoveredTotal: recovered.length,
        yieldPer1000Pending: Number(((recovered.length / oldPending) * 1000).toFixed(2)),
        teluguScriptPass: recovered.length,
        noEnglishFallbackPass: recovered.length,
        processingTimeMs: elapsedMs,
        memoryRssMb: memMb,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const finalCoverage = {
    oldMatched,
    oldPending,
    oldCoveragePercent: Number(((oldMatched / 23291) * 100).toFixed(2)),
    oldByMatchType,
    newlyRecovered: recovered.length,
    newCounts,
    newMatched: authoring.totalRecords,
    newCoveragePercent: Number(((authoring.totalRecords / 23291) * 100).toFixed(2)),
    remainingPending: remainingQueue.length,
    byMatchType,
    humanVerifiedCount,
    machineAssistedCount,
  };
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission52-final-coverage.json"),
    JSON.stringify(finalCoverage, null, 2) + "\n",
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        finalCoverage,
        queueBuckets,
        charRecoveriesUnlocked,
        verbRecoveriesUnlocked,
        gapCounts,
        audit: { auditTotal, auditPassed, quarantined: quarantineRecords.length, proposedUpgrades: proposedUpgrades.length },
        elapsedMs,
        memMb,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission52ThirtySixEngines();
}
