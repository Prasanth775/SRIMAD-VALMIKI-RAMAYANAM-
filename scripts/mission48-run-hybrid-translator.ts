import fs from "node:fs";
import path from "node:path";
import {
  analyzeCharacterLayer2,
  analyzeEnglishLayer1,
  analyzeSanskritLayer4,
  areCharactersRelated,
  englishTokenJaccard,
  FEMALE_CHARACTERS,
  fuseHybridCandidates,
  polishTeluguNaturalness,
  type HybridCandidate,
  type Layer1EnglishAnalysis,
  type Mission47ConfidenceScores,
  type Mission47MatchCategory,
} from "../lib/corpus/mission48-hybrid-translator";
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
  sanskritChars: string[];
  sanskritNeg: boolean;
}

interface RecoveryItem {
  coordinate: string;
  kanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  englishExplanation: string;
  teluguMeaning: string;
  matchCategory: Exclude<Mission47MatchCategory, "PENDING">;
  engine: string;
  sourceCoordinates: string[];
  confidence: Mission47ConfidenceScores;
  fusedScore: number;
  decisionReason: string;
  rejectedCount: number;
}

export function runMission48HybridTranslator() {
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

  // Section 7: Existing 15,018 Meaning Quality Audit (especially Mission 47's 2,730 THEMATIC records)
  let auditedTotal = 0;
  let auditedM47Thematic = 0;
  let auditedPassed = 0;
  let auditedDowngraded = 0;
  const downgradedSamples: Array<{ coordinate: string; oldType: string; newType: string; reason: string }> = [];

  for (const r of Object.values(authoring.records)) {
    const isM47Thematic = r.conversionStatus === "MISSION47_THEMATIC";
    if (isM47Thematic) auditedM47Thematic++;
    if (isM47Thematic || r.shloka % 10 === 1) {
      auditedTotal++;
      const te = (r.teluguMeaning || "").trim();
      const en = (r.englishExplanation || "").trim();
      const hasTelugu = /[\u0C00-\u0C7F]/.test(te) && te !== en;
      if (!hasTelugu) {
        auditedDowngraded++;
        if (downgradedSamples.length < 25) {
          downgradedSamples.push({
            coordinate: r.coordinate,
            oldType: r.matchType,
            newType: "PARTIAL",
            reason: "Missing or non-Telugu explanation.",
          });
        }
        continue;
      }

      if (isM47Thematic && !r.provenance?.humanVerified) {
        const l1 = analyzeEnglishLayer1(en);
        const srcCoord = String(r.sourceCoordinate || "");
        const srcRec = authoring.records[srcCoord];
        if (srcRec && srcRec.englishExplanation) {
          const srcL1 = analyzeEnglishLayer1(srcRec.englishExplanation);
          const charConflict =
            l1.characters.length > 0 &&
            srcL1.characters.length > 0 &&
            !areCharactersRelated(l1.characters, srcL1.characters);
          const tokOverlap = l1.contentTokens.filter((t) => srcL1.contentTokens.includes(t)).length;
          if (charConflict && tokOverlap === 0) {
            r.matchType = "PARTIAL";
            r.conversionStatus = "MISSION48_AUDITED_DOWNGRADE";
            r.partialCoverageNote = "Downgraded to PARTIAL by Mission 48 quality audit due to weak character/topic overlap.";
            auditedDowngraded++;
            if (downgradedSamples.length < 25) {
              downgradedSamples.push({
                coordinate: r.coordinate,
                oldType: "THEMATIC",
                newType: "PARTIAL",
                reason: `Character/topic mismatch with source ${srcCoord}`,
              });
            }
            continue;
          }
        }
      }
      auditedPassed++;
    }
  }

  // Build Engines A-F Indexes
  const exactEnMap = new Map<string, PoolEntry>();
  const semanticPool: PoolEntry[] = [];
  const tokenToPool = new Map<string, number[]>();
  const charActionPool = new Map<string, number[]>();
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

    const sk = analyzeSanskritLayer4(r.uploadedSanskrit || "");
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
      for (const c of l1.characters) {
        for (const a of l1.actions) {
          const key = `${c}:${a}`;
          const arr = charActionPool.get(key) || [];
          arr.push(idx);
          charActionPool.set(key, arr);
        }
      }
    }
  }

  // Incident Clusters from te_authoring.json + daily_365_life_lessons_te.json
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

  // Evaluate all 8,273 pending records via Multi-Engine Candidate Fusion
  const recovered: RecoveryItem[] = [];
  const newCounts: Record<Exclude<Mission47MatchCategory, "PENDING">, number> = {
    EXACT: 0,
    SEMANTIC: 0,
    STRONG_PARTIAL: 0,
    THEMATIC: 0,
    PARTIAL: 0,
  };
  const engineCounts: Record<string, number> = {};
  const kandaRecovery: Record<number, { kanda: number; kandaName: string; recovered: number; pendingBefore: number }> = {};

  let totalCandidatesEvaluated = 0;
  let totalCandidatesRejected = 0;
  let multiShlokaReconstructions = 0;
  let selfLearnedExactCount = 0;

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
    const l4 = analyzeSanskritLayer4(item.uploadedSanskrit);

    const candidates: HybridCandidate[] = [];

    // Candidate from Engine E (Exact English TM)
    const exactHit = exactEnMap.get(l1.paraphraseKey);
    if (exactHit) {
      const cat: Exclude<Mission47MatchCategory, "PENDING"> =
        exactHit.matchType === "EXACT" && l1.cleanedEnglish.toLowerCase() === exactHit.l1.cleanedEnglish.toLowerCase()
          ? "EXACT"
          : "SEMANTIC";
      candidates.push({
        engine: "ENGINE_E_TELUGU_TM",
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
        explanation: `Exact normalized English match with ${exactHit.coordinate}`,
      });
    }

    // Candidate from Engine A + E (Cross-Kanda Semantic & Strong Partial & Partial)
    const hitCounts = new Map<number, number>();
    for (const t of l1.contentTokens) {
      for (const pIdx of tokenToPool.get(t) || []) {
        hitCounts.set(pIdx, (hitCounts.get(pIdx) || 0) + 1);
      }
    }

    let bestSim = 0;
    let bestShared = 0;
    let bestCand: PoolEntry | null = null;
    for (const [pIdx, shared] of Array.from(hitCounts.entries())) {
      if (shared < 3) continue;
      const cand = semanticPool[pIdx];
      if (cand.l1.hasNegation !== l1.hasNegation) continue;
      const sim = englishTokenJaccard(l1.paraphraseKey, cand.l1.paraphraseKey);
      if (sim > bestSim) {
        bestSim = sim;
        bestShared = shared;
        bestCand = cand;
      }
    }

    if (bestCand && bestSim >= 0.34) {
      const cat: Exclude<Mission47MatchCategory, "PENDING"> =
        bestSim >= 0.68 && (bestCand.matchType === "EXACT" || bestCand.matchType === "SEMANTIC")
          ? "SEMANTIC"
          : bestSim >= 0.44 && bestShared >= 4
            ? "STRONG_PARTIAL"
            : "PARTIAL";
      const charOverlap = l2.resolvedCharacters.some((c) => bestCand!.l1.characters.includes(c));
      const charConflict =
        l2.resolvedCharacters.length > 0 &&
        bestCand.l1.characters.length > 0 &&
        !areCharactersRelated(l2.resolvedCharacters, bestCand.l1.characters);
      candidates.push({
        engine: "ENGINE_A_ENGLISH_SEMANTIC",
        matchCategory: cat,
        teluguMeaning: bestCand.te,
        sourceCoordinates: [bestCand.coordinate],
        englishSim: bestSim,
        propositionCoverage: cat === "SEMANTIC" ? 0.92 : cat === "STRONG_PARTIAL" ? 0.78 : 0.52,
        charOverlap,
        charConflict,
        incidentMatch: bestCand.kanda === item.kanda && bestCand.sarga === item.sarga,
        actionOverlap: l1.actions.some((a) => bestCand!.l1.actions.includes(a)),
        negationMatch: bestCand.l1.hasNegation === l1.hasNegation,
        sanskritCharMatch: l4.characters.some((c) => bestCand!.l1.characters.includes(c)),
        sanskritConflict:
          l4.characters.length > 0 &&
          bestCand.l1.characters.length > 0 &&
          !l4.characters.some((c) => bestCand!.l1.characters.includes(c)),
        sourceVerified: bestCand.verified,
        explanation: `Cross-Kanda lexical/semantic match (sim=${bestSim.toFixed(3)}, shared=${bestShared}) with ${bestCand.coordinate}`,
      });
    }

    // Candidate from Engine C (Character-Action Graph Matching)
    if (l2.resolvedCharacters.length > 0 && l1.actions.length > 0) {
      let bestCaSim = 0;
      let bestCaCand: PoolEntry | null = null;
      for (const c of l2.resolvedCharacters) {
        for (const a of l1.actions) {
          for (const idx of (charActionPool.get(`${c}:${a}`) || []).slice(0, 40)) {
            const cand = semanticPool[idx];
            if (cand.l1.hasNegation !== l1.hasNegation) continue;
            const sim = englishTokenJaccard(l1.paraphraseKey, cand.l1.paraphraseKey);
            if (sim >= 0.28 && sim > bestCaSim) {
              bestCaSim = sim;
              bestCaCand = cand;
            }
          }
        }
      }
      if (bestCaCand) {
        candidates.push({
          engine: "ENGINE_C_CHARACTER_GRAPH",
          matchCategory: bestCaSim >= 0.36 ? "PARTIAL" : "THEMATIC",
          teluguMeaning: bestCaCand.te,
          sourceCoordinates: [bestCaCand.coordinate],
          englishSim: bestCaSim,
          propositionCoverage: 0.55,
          charOverlap: true,
          charConflict: false,
          incidentMatch: bestCaCand.kanda === item.kanda && bestCaCand.sarga === item.sarga,
          actionOverlap: true,
          negationMatch: true,
          sanskritCharMatch: l4.characters.some((c) => bestCaCand!.l1.characters.includes(c)),
          sanskritConflict: false,
          sourceVerified: bestCaCand.verified,
          explanation: `Character-action graph match (${l2.resolvedCharacters[0]} + ${l1.actions[0]}, sim=${bestCaSim.toFixed(3)}) with ${bestCaCand.coordinate}`,
        });
      }
    }

    // Candidate from Engine D (Multi-Shloka Incident Reconstruction within same Sarga ±12)
    const sargaList = bySargaRecords.get(ks) || [];
    const supporting: Array<{ coord: string; te: string; sim: number; shared: number; charOverlap: boolean; actionOverlap: boolean }> = [];
    for (const cand of sargaList) {
      const dist = Math.abs(cand.shloka - item.shloka);
      if (dist === 0 || dist > 12) continue;
      if (cand.l1.hasNegation !== l1.hasNegation) continue;

      const charOverlap = l2.resolvedCharacters.some((c) => cand.l1.characters.includes(c));
      const relatedChars = areCharactersRelated(l2.resolvedCharacters, cand.l1.characters);
      const actionOverlap = l1.actions.some((a) => cand.l1.actions.includes(a));
      const locOverlap = l1.locations.some((l) => cand.l1.locations.includes(l));
      const weapOverlap = l1.weapons.some((w) => cand.l1.weapons.includes(w));
      const shared = l1.contentTokens.filter((t) => cand.l1.contentTokens.includes(t)).length;
      const sim = englishTokenJaccard(l1.paraphraseKey, cand.l1.paraphraseKey);

      const qualifies =
        (charOverlap && (sim >= 0.14 || shared >= 2)) ||
        (relatedChars && shared >= 2 && (actionOverlap || locOverlap || weapOverlap)) ||
        (dist <= 5 && (shared >= 2 || (actionOverlap && (locOverlap || weapOverlap || l2.resolvedCharacters.length === 0))));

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
        const bestSup = topSupport[0];
        candidates.push({
          engine: "ENGINE_D_INCIDENT_RECONSTRUCTION",
          matchCategory: "THEMATIC",
          teluguMeaning: combinedTe,
          sourceCoordinates: topSupport.map((s) => s.coord),
          englishSim: Math.max(0.25, bestSup.sim),
          propositionCoverage: 0.68,
          charOverlap: topSupport.some((s) => s.charOverlap),
          charConflict: false,
          incidentMatch: true,
          actionOverlap: topSupport.some((s) => s.actionOverlap),
          negationMatch: true,
          sanskritCharMatch: l4.characters.length > 0,
          sanskritConflict: false,
          sourceVerified: false,
          explanation: `Multi-shloka Sarga ±12 incident reconstruction from ${topSupport.map((s) => s.coord).join(" + ")}`,
        });
      }
    }

    // Candidate from Engine F (Contextual Thematic Incident Clusters: te_authoring + daily_365)
    for (const inc of sargaIncidents.get(ks) || []) {
      const charOverlap = l2.resolvedCharacters.some((c) => inc.characters.includes(c));
      const overlap = l1.contentTokens.filter((t) => inc.tokens.has(t)).length;
      if ((charOverlap && overlap >= 1) || overlap >= 3) {
        candidates.push({
          engine: "ENGINE_F_CONTEXTUAL_THEMATIC",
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
          explanation: `Dharma Samadhana / Daily 365 Sarga incident ${inc.id} (${inc.refCoord}, overlap=${overlap})`,
        });
        break;
      }
    }

    totalCandidatesEvaluated += candidates.length;
    const decision = fuseHybridCandidates(candidates, l1, l2, l4);
    totalCandidatesRejected += decision.rejectedReasons.length;

    if (decision.accepted && decision.chosen && decision.confidence) {
      const ch = decision.chosen;
      if (ch.engine === "ENGINE_D_INCIDENT_RECONSTRUCTION") multiShlokaReconstructions++;

      recovered.push({
        coordinate: item.coordinate,
        kanda: item.kanda,
        kandaName: item.kandaName,
        sarga: item.sarga,
        shloka: item.shloka,
        englishExplanation: item.englishExplanation,
        teluguMeaning: ch.teluguMeaning,
        matchCategory: ch.matchCategory,
        engine: ch.engine,
        sourceCoordinates: ch.sourceCoordinates,
        confidence: decision.confidence,
        fusedScore: decision.fusedScore,
        decisionReason: decision.decisionReason,
        rejectedCount: decision.rejectedReasons.length,
      });

      newCounts[ch.matchCategory]++;
      engineCounts[ch.engine] = (engineCounts[ch.engine] || 0) + 1;
      kandaRecovery[item.kanda].recovered++;

      // Section 8: Self-learning ONLY for high-confidence EXACT/SEMANTIC
      if ((ch.matchCategory === "EXACT" || ch.matchCategory === "SEMANTIC") && decision.confidence.overall >= 0.8 && !exactEnMap.has(l1.paraphraseKey)) {
        exactEnMap.set(l1.paraphraseKey, {
          coordinate: item.coordinate,
          kanda: item.kanda,
          sarga: item.sarga,
          shloka: item.shloka,
          te: ch.teluguMeaning,
          matchType: ch.matchCategory,
          verified: false,
          l1,
          sanskritChars: l4.characters,
          sanskritNeg: l4.hasNegation,
        });
        selfLearnedExactCount++;
      }
    }
  }

  const elapsedMs = Date.now() - startTime;
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

  // Section 9: Strict 2,000-Shloka Benchmark (Mission 47 vs Mission 48)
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

  const m47Cov = JSON.parse(
    fs.readFileSync(path.join(REPORTS_DIR, "mission47-final-coverage.json"), "utf8")
  ) as { oldPending: number; newlyRecovered: number };
  const m47YieldPer1k = Number(((m47Cov.newlyRecovered / m47Cov.oldPending) * 1000).toFixed(2));
  const m48YieldPer1k = Number(((recovered.length / oldPending) * 1000).toFixed(2));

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
      contextUsed: r.engine,
      conversionStatus: `MISSION48_${r.matchCategory}`,
      reviewStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      authoringStatus: "MACHINE_ASSISTED_REVIEW_REQUIRED",
      partialCoverageNote:
        r.matchCategory === "THEMATIC"
          ? "Thematic incident/multi-shloka Telugu context (not a literal translation of this individual shloka)."
          : r.matchCategory === "STRONG_PARTIAL" || r.matchCategory === "PARTIAL"
            ? `${r.matchCategory} Telugu coverage from Mission 48 multi-engine fusion.`
            : null,
      provenance: {
        uploadedSource: `te_shloka_authoring_queue#${r.coordinate}`,
        authoringMethod: "mission48_multi_engine_hybrid",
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

  authoring.schemaVersion = 14;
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
        schemaVersion: 10,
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

  // Write JSON deliverables
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission48-engine-fusion-report.json"),
    JSON.stringify(
      {
        totalPendingEvaluated: oldPending,
        totalCandidatesEvaluated,
        totalCandidatesAccepted: recovered.length,
        totalCandidatesRejected,
        engineCounts,
        selfLearnedExactCount,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission48-incident-reconstruction.json"),
    JSON.stringify(
      {
        multiShlokaReconstructions,
        sargasWithIncidentClusters: sargaIncidents.size,
        examples: recovered.filter((r) => r.engine === "ENGINE_D_INCIDENT_RECONSTRUCTION").slice(0, 50),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission48-translation-memory-report.json"),
    JSON.stringify(
      {
        exactEnMapSize: exactEnMap.size,
        semanticPoolSize: semanticPool.length,
        charActionIndexKeys: charActionPool.size,
        selfLearnedExactCount,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission48-quality-audit.json"),
    JSON.stringify(
      {
        auditedTotal,
        auditedM47Thematic,
        auditedPassed,
        auditedDowngraded,
        downgradedSamples,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission48-recovery-results.json"),
    JSON.stringify(
      {
        newlyRecovered: recovered.length,
        newCounts,
        engineCounts,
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

  const benchmarkDoc = {
    sampledTotal: benchSample.length,
    mission47: {
      newlyRecoveredTotal: m47Cov.newlyRecovered,
      yieldPer1000Pending: m47YieldPer1k,
    },
    mission48: {
      newlyRecoveredTotal: recovered.length,
      yieldPer1000Pending: m48YieldPer1k,
      sampledRecovered: benchRecovered,
      teluguScriptPass: benchTeluguScriptPass,
      noEnglishFallbackPass: benchNoEnglishFallback,
      falsePositives: benchFalsePositives,
      avgPropositionCoverage: benchRecovered ? Number((sumPropCov / benchRecovered).toFixed(3)) : 0,
      avgTeluguNaturalness: benchRecovered ? Number((sumNaturalness / benchRecovered).toFixed(3)) : 0,
      processingTimeMs: elapsedMs,
      memoryRssMb: memMb,
    },
    yieldRatioOverMission47: Number((m48YieldPer1k / Math.max(0.01, m47YieldPer1k)).toFixed(2)),
  };
  fs.writeFileSync(
    path.join(REPORTS_DIR, "mission48-benchmark.json"),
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
    path.join(REPORTS_DIR, "mission48-final-coverage.json"),
    JSON.stringify(finalCoverage, null, 2) + "\n",
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        finalCoverage,
        benchmarkDoc,
        audit: { auditedTotal, auditedM47Thematic, auditedPassed, auditedDowngraded },
        engineCounts,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  runMission48HybridTranslator();
}
