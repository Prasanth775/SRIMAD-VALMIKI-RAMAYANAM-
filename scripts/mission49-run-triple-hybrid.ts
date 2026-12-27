import fs from "node:fs";
import path from "node:path";
import {
  analyzeCharacterLayer2,
  analyzeEnglishLayer1,
  analyzeSanskritLayer4,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  polishTeluguNaturalness,
  runEngineFourTeluguFusion,
  sanskritTokenSimilarity,
  type Layer1EnglishAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
  type TripleEngineCandidate,
} from "../lib/corpus/mission49-triple-hybrid";
import { normalizeSanskritSandhiAware } from "./mission32-meaning-intelligence";

const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");
const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");

interface PoolEntry {
  coordinate: string;
  kanda: number;
  sarga: number;
  shloka: number;
  te: string;
  matchType: string;
  verified: boolean;
  l1: Layer1EnglishAnalysis;
  skNorm: string;
  sanskritChars: string[];
  sanskritNeg: boolean;
}

interface RecoveryRecord {
  coordinate: string;
  kanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  englishExplanation: string;
  teluguMeaning: string;
  matchCategory: Exclude<Mission47MatchCategory, "PENDING">;
  engineSource: string;
  sourceCoordinates: string[];
  confidence: Mission47ConfidenceScores;
  fusedScore: number;
  independentClusters: number;
  decisionReason: string;
}

export function runMission49TripleHybrid() {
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

  // Section 9: Audit Existing 17,747 Meanings (all 10,675 THEMATIC + stratified sample)
  let auditedTotal = 0;
  let auditedThematic = 0;
  let auditedPassed = 0;
  let quarantinedCount = 0;
  const quarantinedSamples: Array<{ coordinate: string; matchType: string; reason: string }> = [];

  for (const r of Object.values(authoring.records)) {
    const isThematic = r.matchType === "THEMATIC";
    if (isThematic) auditedThematic++;
    if (isThematic || r.shloka % 10 === 1) {
      auditedTotal++;
      const te = (r.teluguMeaning || "").trim();
      const en = (r.englishExplanation || "").trim();
      if (!te || te === en || !/[\u0C00-\u0C7F]/.test(te)) {
        quarantinedCount++;
        if (quarantinedSamples.length < 30) {
          quarantinedSamples.push({ coordinate: r.coordinate, matchType: r.matchType, reason: "Missing or non-Telugu text" });
        }
        continue;
      }
      if (isThematic && !r.provenance?.humanVerified && r.sourceCoordinate) {
        const srcRec = authoring.records[String(r.sourceCoordinate)];
        if (srcRec?.englishExplanation) {
          const l1 = analyzeEnglishLayer1(en);
          const srcL1 = analyzeEnglishLayer1(srcRec.englishExplanation);
          const charConflict =
            l1.characters.length > 0 &&
            srcL1.characters.length > 0 &&
            !areCharactersRelated(l1.characters, srcL1.characters);
          const overlap = l1.contentTokens.filter((t) => srcL1.contentTokens.includes(t)).length;
          if (charConflict && overlap === 0) {
            quarantinedCount++;
            if (quarantinedSamples.length < 30) {
              quarantinedSamples.push({
                coordinate: r.coordinate,
                matchType: r.matchType,
                reason: `Weak character/topic link to ${r.sourceCoordinate}`,
              });
            }
            continue;
          }
        }
      }
      auditedPassed++;
    }
  }

  // Build Engines 1, 2, 3 Indexes
  const exactEnMap = new Map<string, PoolEntry>();
  const semanticPool: PoolEntry[] = [];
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

    // Never train exact/semantic TM on THEMATIC or PARTIAL
    if (r.matchType === "THEMATIC" || r.matchType === "PARTIAL") continue;

    const skRaw = r.uploadedSanskrit || "";
    const skNorm = normalizeSanskritSandhiAware(skRaw);
    const sk = analyzeSanskritLayer4(skRaw);
    const verified = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";

    const entry: PoolEntry = {
      coordinate: r.coordinate,
      kanda: r.kanda,
      sarga: r.sarga,
      shloka: r.shloka,
      te,
      matchType: r.matchType,
      verified,
      l1,
      skNorm,
      sanskritChars: sk.characters,
      sanskritNeg: sk.hasNegation,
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

  // Narrative Incident Clusters from te_authoring.json + daily_365_life_lessons_te.json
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
      const firstTwoTe = polishTeluguNaturalness(storyTe.split(/(?<=[.।!?])\s+/).slice(0, 2));
      const l1 = analyzeEnglishLayer1(storyEn);
      const toks = new Set(l1.contentTokens);
      for (const ref of Array.isArray(inc.exactShlokaReferences) ? inc.exactShlokaReferences : []) {
        const parts = String(ref).split(".").map(Number);
        if (parts.length !== 3) continue;
        const ks = `${parts[0]}.${parts[1]}`;
        const list = sargaIncidents.get(ks) || [];
        list.push({ id, refCoord: ref, te: firstTwoTe, tokens: toks, characters: l1.characters });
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

  // Run Triple-Hybrid Engines 1-3 + Engine 4 Fusion across all 5,544 pending records
  const recovered: RecoveryRecord[] = [];
  const newCounts: Record<Exclude<Mission47MatchCategory, "PENDING">, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    STRONG_PARTIAL: 0,
    THEMATIC: 0,
    PARTIAL: 0,
  };
  const engineSourceCounts: Record<string, number> = {};
  const kandaRecovery: Record<number, { kanda: number; kandaName: string; recovered: number; pendingBefore: number }> = {};

  let engine1Candidates = 0;
  let engine2Candidates = 0;
  let engine3Candidates = 0;
  let fusionRejectedTotal = 0;

  for (const item of queueDoc.queue) {
    if (!kandaRecovery[item.kanda]) {
      kandaRecovery[item.kanda] = { kanda: item.kanda, kandaName: item.kandaName, recovered: 0, pendingBefore: 0 };
    }
    kandaRecovery[item.kanda].pendingBefore++;

    const l1 = analyzeEnglishLayer1(item.englishExplanation);
    const ks = `${item.kanda}.${item.sarga}`;
    for (const c of l1.characters) {
      if (FEMALE_CHARACTERS.has(c)) lastFemaleBySarga.set(ks, c);
      else lastMaleBySarga.set(ks, c);
    }
    const l2 = analyzeCharacterLayer2(l1, lastMaleBySarga.get(ks), lastFemaleBySarga.get(ks));
    const skNorm = normalizeSanskritSandhiAware(item.uploadedSanskrit);
    const l4 = analyzeSanskritLayer4(item.uploadedSanskrit);

    const candidates: TripleEngineCandidate[] = [];

    // ENGINE 1: English Semantic Intelligence (Exact + Cross-Kanda Paraphrase / TM)
    const exactHit = exactEnMap.get(l1.paraphraseKey);
    if (exactHit) {
      engine1Candidates++;
      const cat: Exclude<Mission47MatchCategory, "PENDING"> =
        exactHit.matchType === "EXACT" && l1.cleanedEnglish.toLowerCase() === exactHit.l1.cleanedEnglish.toLowerCase()
          ? "EXACT"
          : "SEMANTIC";
      candidates.push({
        engine: "ENGINE_E_TELUGU_TM",
        engineSource: "ENGINE_1_ENGLISH",
        provenanceCluster: `TM:${exactHit.coordinate}`,
        matchCategory: cat,
        teluguMeaning: exactHit.te,
        sourceCoordinates: [exactHit.coordinate],
        englishSim: 1.0,
        propositionCoverage: 1.0,
        charOverlap: l2.resolvedCharacters.some((c) => exactHit.l1.characters.includes(c)),
        charConflict:
          l2.resolvedCharacters.length > 0 &&
          exactHit.l1.characters.length > 0 &&
          !l2.resolvedCharacters.some((c) => exactHit.l1.characters.includes(c)),
        incidentMatch: exactHit.kanda === item.kanda && exactHit.sarga === item.sarga,
        actionOverlap: true,
        negationMatch: exactHit.l1.hasNegation === l1.hasNegation,
        sanskritCharMatch: l4.characters.some((c) => exactHit.l1.characters.includes(c)),
        sanskritConflict:
          l4.characters.length > 0 &&
          exactHit.l1.characters.length > 0 &&
          !l4.characters.some((c) => exactHit.l1.characters.includes(c)),
        sourceVerified: exactHit.verified,
        explanation: `Exact English paraphrase match with ${exactHit.coordinate}`,
      });
    }

    const hitCounts = new Map<number, number>();
    for (const t of l1.contentTokens) {
      for (const pIdx of tokenToPool.get(t) || []) {
        hitCounts.set(pIdx, (hitCounts.get(pIdx) || 0) + 1);
      }
    }
    let bestEnSim = 0;
    let bestEnShared = 0;
    let bestEnCand: PoolEntry | null = null;
    for (const [pIdx, shared] of Array.from(hitCounts.entries())) {
      if (shared < 3) continue;
      const cand = semanticPool[pIdx];
      if (cand.l1.hasNegation !== l1.hasNegation) continue;
      const sim = englishTokenJaccard(l1.paraphraseKey, cand.l1.paraphraseKey);
      if (sim > bestEnSim) {
        bestEnSim = sim;
        bestEnShared = shared;
        bestEnCand = cand;
      }
    }
    if (bestEnCand && bestEnSim >= 0.32) {
      engine1Candidates++;
      const cat: Exclude<Mission47MatchCategory, "PENDING"> =
        bestEnSim >= 0.68 && (bestEnCand.matchType === "EXACT" || bestEnCand.matchType === "SEMANTIC")
          ? "SEMANTIC"
          : bestEnSim >= 0.44 && bestEnShared >= 4
            ? "STRONG_PARTIAL"
            : "PARTIAL";
      candidates.push({
        engine: "ENGINE_A_ENGLISH_SEMANTIC",
        engineSource: "ENGINE_1_ENGLISH",
        provenanceCluster: `TM:${bestEnCand.coordinate}`,
        matchCategory: cat,
        teluguMeaning: bestEnCand.te,
        sourceCoordinates: [bestEnCand.coordinate],
        englishSim: bestEnSim,
        propositionCoverage: cat === "SEMANTIC" ? 0.92 : cat === "STRONG_PARTIAL" ? 0.78 : 0.52,
        charOverlap: l2.resolvedCharacters.some((c) => bestEnCand!.l1.characters.includes(c)),
        charConflict:
          l2.resolvedCharacters.length > 0 &&
          bestEnCand.l1.characters.length > 0 &&
          !areCharactersRelated(l2.resolvedCharacters, bestEnCand.l1.characters),
        incidentMatch: bestEnCand.kanda === item.kanda && bestEnCand.sarga === item.sarga,
        actionOverlap: l1.actions.some((a) => bestEnCand!.l1.actions.includes(a)),
        negationMatch: bestEnCand.l1.hasNegation === l1.hasNegation,
        sanskritCharMatch: l4.characters.some((c) => bestEnCand!.l1.characters.includes(c)),
        sanskritConflict:
          l4.characters.length > 0 &&
          bestEnCand.l1.characters.length > 0 &&
          !l4.characters.some((c) => bestEnCand!.l1.characters.includes(c)),
        sourceVerified: bestEnCand.verified,
        explanation: `English semantic match (sim=${bestEnSim.toFixed(3)}, shared=${bestEnShared}) with ${bestEnCand.coordinate}`,
      });
    }

    // ENGINE 2: Sanskrit Intelligence (Parallel Sanskrit verse retrieval)
    const skHits = new Map<number, number>();
    for (const st of skNorm.split(/\s+/).filter((w) => w.length >= 3)) {
      for (const pIdx of skTokenToPool.get(st) || []) {
        skHits.set(pIdx, (skHits.get(pIdx) || 0) + 1);
      }
    }
    let bestSkSim = 0;
    let bestSkCand: PoolEntry | null = null;
    for (const [pIdx, sh] of Array.from(skHits.entries())) {
      if (sh < 2) continue;
      const cand = semanticPool[pIdx];
      const skSim = sanskritTokenSimilarity(skNorm, cand.skNorm);
      if (skSim > bestSkSim) {
        bestSkSim = skSim;
        bestSkCand = cand;
      }
    }
    if (bestSkCand && bestSkSim >= 0.4) {
      engine2Candidates++;
      const enSim = englishTokenJaccard(l1.paraphraseKey, bestSkCand.l1.paraphraseKey);
      const cat: Exclude<Mission47MatchCategory, "PENDING"> =
        bestSkSim >= 0.65 && enSim >= 0.5 ? "SEMANTIC" : enSim >= 0.35 ? "STRONG_PARTIAL" : "PARTIAL";
      candidates.push({
        engine: "ENGINE_B_SANSKRIT_SUPPORT",
        engineSource: "ENGINE_2_SANSKRIT",
        provenanceCluster: `SK:${bestSkCand.coordinate}`,
        matchCategory: cat,
        teluguMeaning: bestSkCand.te,
        sourceCoordinates: [bestSkCand.coordinate],
        englishSim: Math.max(enSim, bestSkSim * 0.8),
        propositionCoverage: cat === "SEMANTIC" ? 0.9 : 0.7,
        charOverlap: l2.resolvedCharacters.some((c) => bestSkCand!.l1.characters.includes(c)),
        charConflict:
          l2.resolvedCharacters.length > 0 &&
          bestSkCand.l1.characters.length > 0 &&
          !areCharactersRelated(l2.resolvedCharacters, bestSkCand.l1.characters),
        incidentMatch: bestSkCand.kanda === item.kanda && bestSkCand.sarga === item.sarga,
        actionOverlap: l1.actions.some((a) => bestSkCand!.l1.actions.includes(a)),
        negationMatch: bestSkCand.l1.hasNegation === l1.hasNegation,
        sanskritCharMatch: true,
        sanskritConflict: false,
        sourceVerified: bestSkCand.verified,
        explanation: `Sanskrit verse correspondence (skSim=${bestSkSim.toFixed(3)}, enSim=${enSim.toFixed(3)}) with ${bestSkCand.coordinate}`,
      });
    }

    // ENGINE 3: Ramayana Narrative Intelligence (Sarga ±16 Incident Sequence + Incident Clusters + Sarga ±1 Continuity)
    const sargaList = bySargaRecords.get(ks) || [];
    const supporting: Array<{ coord: string; te: string; sim: number; shared: number; charOverlap: boolean; actionOverlap: boolean }> = [];
    for (const cand of sargaList) {
      const dist = Math.abs(cand.shloka - item.shloka);
      if (dist === 0 || dist > 16) continue;
      if (cand.l1.hasNegation !== l1.hasNegation) continue;

      const charOverlap = l2.resolvedCharacters.some((c) => cand.l1.characters.includes(c));
      const relatedChars = areCharactersRelated(l2.resolvedCharacters, cand.l1.characters);
      const actionOverlap = l1.actions.some((a) => cand.l1.actions.includes(a));
      const locOverlap = l1.locations.some((l) => cand.l1.locations.includes(l));
      const weapOverlap = l1.weapons.some((w) => cand.l1.weapons.includes(w));
      const shared = l1.contentTokens.filter((t) => cand.l1.contentTokens.includes(t)).length;
      const sim = englishTokenJaccard(l1.paraphraseKey, cand.l1.paraphraseKey);

      const qualifies =
        (charOverlap && (sim >= 0.12 || shared >= 1)) ||
        (relatedChars && (shared >= 1 || actionOverlap || locOverlap || weapOverlap)) ||
        (dist <= 6 && (shared >= 2 || actionOverlap || locOverlap || weapOverlap));

      if (qualifies) {
        supporting.push({
          coord: cand.rec.coordinate,
          te: cand.rec.teluguMeaning,
          sim,
          shared,
          charOverlap: charOverlap || relatedChars,
          actionOverlap,
        });
      }
    }

    if (supporting.length > 0) {
      supporting.sort((a, b) => b.sim - a.sim || b.shared - a.shared);
      const topSupport = supporting.slice(0, 2);
      const combinedTe = polishTeluguNaturalness(topSupport.map((s) => s.te));
      if (combinedTe.length >= 20) {
        engine3Candidates++;
        candidates.push({
          engine: "ENGINE_D_INCIDENT_RECONSTRUCTION",
          engineSource: "ENGINE_3_NARRATIVE",
          provenanceCluster: `NAR:${ks}`,
          matchCategory: "THEMATIC",
          teluguMeaning: combinedTe,
          sourceCoordinates: topSupport.map((s) => s.coord),
          englishSim: Math.max(0.24, topSupport[0].sim),
          propositionCoverage: 0.66,
          charOverlap: topSupport.some((s) => s.charOverlap),
          charConflict: false,
          incidentMatch: true,
          actionOverlap: topSupport.some((s) => s.actionOverlap),
          negationMatch: true,
          sanskritCharMatch: l4.characters.length > 0,
          sanskritConflict: false,
          sourceVerified: false,
          explanation: `Sarga ±16 narrative incident reconstruction from ${topSupport.map((s) => s.coord).join(" + ")}`,
        });
      }
    }

    // Sarga Incident Clusters (Dharma Samadhana / Daily 365)
    for (const inc of sargaIncidents.get(ks) || []) {
      const charOverlap = l2.resolvedCharacters.some((c) => inc.characters.includes(c));
      const overlap = l1.contentTokens.filter((t) => inc.tokens.has(t)).length;
      if (charOverlap || overlap >= 2) {
        engine3Candidates++;
        candidates.push({
          engine: "ENGINE_F_CONTEXTUAL_THEMATIC",
          engineSource: "ENGINE_3_NARRATIVE",
          provenanceCluster: `INC:${inc.id}`,
          matchCategory: "THEMATIC",
          teluguMeaning: inc.te,
          sourceCoordinates: [inc.refCoord],
          englishSim: Math.min(0.55, 0.25 + overlap * 0.06),
          propositionCoverage: 0.62,
          charOverlap,
          charConflict: false,
          incidentMatch: true,
          actionOverlap: false,
          negationMatch: true,
          sanskritCharMatch: l4.characters.length > 0,
          sanskritConflict: false,
          sourceVerified: true,
          explanation: `Incident cluster ${inc.id} (${inc.refCoord}, overlap=${overlap})`,
        });
        break;
      }
    }

    // ENGINE 4: Telugu Fusion Engine
    const fusion = runEngineFourTeluguFusion(candidates, l1, l2, l4);
    fusionRejectedTotal += fusion.rejectedReasons.length;

    if (fusion.accepted && fusion.chosen && fusion.confidence) {
      const ch = fusion.chosen;
      recovered.push({
        coordinate: item.coordinate,
        kanda: item.kanda,
        kandaName: item.kandaName,
        sarga: item.sarga,
        shloka: item.shloka,
        englishExplanation: item.englishExplanation,
        teluguMeaning: ch.teluguMeaning,
        matchCategory: ch.matchCategory,
        engineSource: ch.engineSource,
        sourceCoordinates: ch.sourceCoordinates,
        confidence: fusion.confidence,
        fusedScore: fusion.fusedScore,
        independentClusters: fusion.independentClusters,
        decisionReason: fusion.decisionReason,
      });

      newCounts[ch.matchCategory]++;
      engineSourceCounts[ch.engineSource] = (engineSourceCounts[ch.engineSource] || 0) + 1;
      kandaRecovery[item.kanda].recovered++;
    }
  }

  const elapsedMs = Date.now() - startTime;
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

  // Section 11: 2,000-Shloka Benchmark (Mission 48 vs Mission 49)
  const step = Math.max(1, Math.floor(queueDoc.queue.length / 2000));
  const benchSample = queueDoc.queue.filter((_, i) => i % step === 0).slice(0, 2000);
  const recMap = new Map(recovered.map((r) => [r.coordinate, r]));
  let benchRecovered = 0;
  let benchTeluguScriptPass = 0;
  let benchNoEnglishFallback = 0;
  let benchFalsePositives = 0;
  let sumPropCov = 0;
  let sumNaturalness = 0;

  for (const bItem of benchSample) {
    const r = recMap.get(bItem.coordinate);
    if (!r) continue;
    benchRecovered++;
    if (/[\u0C00-\u0C7F]/.test(r.teluguMeaning)) benchTeluguScriptPass++;
    if (r.teluguMeaning.trim() !== bItem.englishExplanation.trim()) benchNoEnglishFallback++;
    if (r.confidence.negationConsistency === 0 || r.confidence.characterConsistency < 0.3) benchFalsePositives++;
    sumPropCov += r.confidence.propositionCoverage;
    sumNaturalness += r.confidence.teluguNaturalness;
  }

  const m48Cov = JSON.parse(
    fs.readFileSync(path.join(REPORTS_DIR, "mission48-final-coverage.json"), "utf8")
  ) as { oldPending: number; newlyRecovered: number };
  const m48YieldPer1k = Number(((m48Cov.newlyRecovered / m48Cov.oldPending) * 1000).toFixed(2));
  const m49YieldPer1k = Number(((recovered.length / oldPending) * 1000).toFixed(2));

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
      teluguExplanation: r.teluguMeaning,
      teluguMeaning: r.teluguMeaning,
      matchType: r.matchCategory,
      sourceCoordinate: r.sourceCoordinates[0],
      sourceSanskritCorrespondence: r.confidence.sanskritCorrespondence >= 0.8,
      explanationEvidence: r.decisionReason,
      contextUsed: r.engineSource,
      conversionStatus: `MISSION49_${r.matchCategory}`,
      reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      partialCoverageNote:
        r.matchCategory === "THEMATIC"
          ? "Thematic incident/multi-shloka Telugu context (not a literal translation of this individual shloka)."
          : r.matchCategory === "STRONG_PARTIAL" || r.matchCategory === "PARTIAL"
            ? `${r.matchCategory} Telugu coverage from Mission 49 triple-hybrid fusion.`
            : null,
      provenance: {
        uploadedSource: `te_shloka_authoring_queue#${r.coordinate}`,
        authoringMethod: "mission49_triple_hybrid",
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
        teluguExplanation: r.teluguMeaning,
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
  for (const r of Object.values(authoring.records)) {
    byMatchType[r.matchType] = (byMatchType[r.matchType] || 0) + 1;
  }
  const remainingQueue = queueDoc.queue.filter((q) => !recoveredSet.has(q.coordinate));
  byMatchType.PENDING = remainingQueue.length;

  authoring.schemaVersion = 15;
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
        schemaVersion: 11,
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

  // Write all JSON reports
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-english-engine-report.json"),
    JSON.stringify(
      {
        totalProcessed: oldPending,
        candidatesGenerated: engine1Candidates,
        acceptedFromEngine1: engineSourceCounts.ENGINE_1_ENGLISH || 0,
        exactEnMapSize: exactEnMap.size,
        semanticPoolSize: semanticPool.length,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-sanskrit-engine-report.json"),
    JSON.stringify(
      {
        totalProcessed: oldPending,
        candidatesGenerated: engine2Candidates,
        acceptedFromEngine2: engineSourceCounts.ENGINE_2_SANSKRIT || 0,
        sanskritTokenIndexKeys: skTokenToPool.size,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-narrative-engine-report.json"),
    JSON.stringify(
      {
        totalProcessed: oldPending,
        candidatesGenerated: engine3Candidates,
        acceptedFromEngine3: engineSourceCounts.ENGINE_3_NARRATIVE || 0,
        sargasWithIncidentClusters: sargaIncidents.size,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-telugu-fusion-report.json"),
    JSON.stringify(
      {
        totalAccepted: recovered.length,
        totalRejectedCandidates: fusionRejectedTotal,
        engineSourceCounts,
        humanVerifiedCount: 0,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-recovery-results.json"),
    JSON.stringify(
      {
        newlyRecovered: recovered.length,
        newCounts,
        engineSourceCounts,
        kandaRecovery: Object.values(kandaRecovery).sort((a, b) => a.kanda - b.kanda),
        samplesByCategory: {
          EXACT: recovered.filter((r) => r.matchCategory === "EXACT").slice(0, 10),
          SEMANTIC: recovered.filter((r) => r.matchCategory === "SEMANTIC").slice(0, 10),
          STRONG_PARTIAL: recovered.filter((r) => r.matchCategory === "STRONG_PARTIAL").slice(0, 10),
          THEMATIC: recovered.filter((r) => r.matchCategory === "THEMATIC").slice(0, 10),
          PARTIAL: recovered.filter((r) => r.matchCategory === "PARTIAL").slice(0, 10),
        },
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-existing-quality-audit.json"),
    JSON.stringify(
      {
        auditedTotal,
        auditedThematic,
        auditedPassed,
        quarantinedCount,
        quarantinedSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const benchmarkDoc = {
    sampledTotal: benchSample.length,
    mission48: {
      newlyRecoveredTotal: m48Cov.newlyRecovered,
      yieldPer1000Pending: m48YieldPer1k,
    },
    mission49: {
      newlyRecoveredTotal: recovered.length,
      yieldPer1000Pending: m49YieldPer1k,
      sampledRecovered: benchRecovered,
      teluguScriptPass: benchTeluguScriptPass,
      noEnglishFallbackPass: benchNoEnglishFallback,
      falsePositives: benchFalsePositives,
      avgPropositionCoverage: benchRecovered ? Number((sumPropCov / benchRecovered).toFixed(3)) : 0,
      avgTeluguNaturalness: benchRecovered ? Number((sumNaturalness / benchRecovered).toFixed(3)) : 0,
      processingTimeMs: elapsedMs,
      memoryRssMb: memMb,
    },
    yieldRatioOverMission48: Number((m49YieldPer1k / Math.max(0.01, m48YieldPer1k)).toFixed(2)),
  };
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-benchmark.json"),
    JSON.stringify(benchmarkDoc, null, 2) + "\n",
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
  };
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission49-final-coverage.json"),
    JSON.stringify(finalCoverage, null, 2) + "\n",
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        finalCoverage,
        benchmarkDoc,
        audit: { auditedTotal, auditedThematic, auditedPassed, quarantinedCount },
        engineSourceCounts,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission49TripleHybrid();
}
