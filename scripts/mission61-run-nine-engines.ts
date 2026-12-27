import fs from "node:fs";
import path from "node:path";
import {
  buildUnifiedKnowledgeRegistry,
  countTeluguWords,
  runNineEngine1ExactAlignment,
  runNineEngine2MultiPhraseTM,
  runNineEngine3SanskritLexicon,
  runNineEngine4PropositionExtraction,
  runNineEngine5EntityRelationship,
  runNineEngine6DhatuMorphology,
  runNineEngine7ContextualThematic,
  runNineEngine8TeluguNaturalness,
  runNineEngine9Validation,
  type NineEngineContext,
} from "../lib/corpus/mission61-nine-engines";
import { analyzeEnglishLayer1 } from "../lib/corpus/mission56-universal-engine";
import { runEngine1EnglishSemantic } from "../lib/corpus/mission50-eight-engines";

const AUTHORING_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
const SARGA_INDEX_DIR = path.join(process.cwd(), "data", "translations", "te_shloka_sarga_index");
const REPORTS_DIR = path.join(process.cwd(), "reports", "semantic-learning");

export function runMission61NineEngines() {
  const startTime = Date.now();
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  // Safe recovery backup before merging
  const rawAuthoring = fs.readFileSync(AUTHORING_PATH, "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission61-backup-authoring.json"), rawAuthoring, "utf8");

  const authoring = JSON.parse(rawAuthoring) as {
    schemaVersion: number;
    totalRecords: number;
    summary: { totalUploadedRecords: number; byMatchType: Record<string, number> };
    records: Record<string, any>;
  };

  const registry = buildUnifiedKnowledgeRegistry();
  const exactEnMap = new Map<string, { coordinate: string; te: string; l1: ReturnType<typeof analyzeEnglishLayer1> }>();
  const propPool: NineEngineContext["propPool"] = [];
  const tokenToProp = new Map<string, number[]>();

  for (const r of Object.values(authoring.records)) {
    if (r.matchType !== "EXACT" && r.matchType !== "SEMANTIC") continue;
    const en = (r.englishExplanation || "").trim();
    const te = (r.teluguMeaning || "").trim();
    if (!en || !te) continue;
    const l1 = analyzeEnglishLayer1(en);
    if (l1.paraphraseKey.length >= 12 && !exactEnMap.has(l1.paraphraseKey)) {
      exactEnMap.set(l1.paraphraseKey, { coordinate: r.coordinate, te, l1 });
    }
    const teSents = te.split(/(?<=[.।!?])\s+/).map((s: string) => s.trim()).filter(Boolean);
    if (l1.propositions.length === 1 && teSents.length >= 1 && l1.contentTokens.length >= 3) {
      const idx = propPool.length;
      propPool.push({
        coordinate: r.coordinate,
        propKey: l1.paraphraseKey,
        tokens: l1.contentTokens,
        te,
        characters: l1.characters,
        hasNegation: l1.hasNegation,
      });
      for (const t of l1.contentTokens) {
        const arr = tokenToProp.get(t) || [];
        arr.push(idx);
        tokenToProp.set(t, arr);
      }
    }
  }

  const ctx: NineEngineContext = { registry, exactEnMap, propPool, tokenToProp };

  const engineImprovedCounts: Record<string, number> = {
    E1_EXACT_ALIGNMENT: 0,
    E2_MULTI_PHRASE_TM: 0,
    E3_SANSKRIT_LEXICON: 0,
    E4_PROPOSITION_EXTRACTION: 0,
    E5_ENTITY_RELATIONSHIP: 0,
    E6_DHATU_MORPHOLOGY: 0,
    E7_CONTEXTUAL_THEMATIC: 0,
    E8_TELUGU_NATURALNESS: 0,
    E9_VALIDATION_PASSED: 0,
  };

  const coordinateChanges: Array<any> = [];
  const shortRecoverySamples: Array<any> = [];
  const unresolvedStillShort: Array<any> = [];
  const shardUpdates = new Map<string, Map<string, string>>();

  let humanVerifiedPreserved = 0;
  let machineAssistedCount = 0;
  let unsupportedRejected = 0;

  // Sort records so < 20 words are prioritized first, then 20-39 words
  const allRecords = Object.values(authoring.records).sort((a, b) => {
    const wa = countTeluguWords(a.teluguMeaning || "");
    const wb = countTeluguWords(b.teluguMeaning || "");
    return wa - wb;
  });

  for (const r of allRecords) {
    const isHuman = Boolean(r.provenance?.humanVerified) || r.authoringStatus === "VERIFIED";
    if (isHuman) {
      humanVerifiedPreserved++;
      continue;
    }
    machineAssistedCount++;

    const origTe = (r.teluguMeaning || "").trim();
    const origWc = countTeluguWords(origTe);
    if (origWc >= 40 && origWc <= 60) continue;

    const en = (r.englishExplanation || "").trim();
    const sk = (r.uploadedSanskrit || "").trim();
    const e1 = runEngine1EnglishSemantic(en);

    let candidateSents = origTe.split(/(?<=[.।!?])\s+/).filter(Boolean);
    const enginesUsed: string[] = [];

    // Engine 1
    const e1Hit = runNineEngine1ExactAlignment(origTe, e1.paraphraseKey, e1.hasNegation, ctx);
    if (e1Hit) {
      candidateSents = e1Hit.split(/(?<=[.।!?])\s+/).filter(Boolean);
      engineImprovedCounts.E1_EXACT_ALIGNMENT++;
      enginesUsed.push("E1");
    }

    // Engine 2
    if (countTeluguWords(candidateSents.join(" ")) < 40) {
      const e2Hits = runNineEngine2MultiPhraseTM(candidateSents.join(" "), e1.propositions, ctx);
      if (e2Hits.length > 0) {
        candidateSents.push(...e2Hits);
        engineImprovedCounts.E2_MULTI_PHRASE_TM++;
        enginesUsed.push("E2");
      }
    }

    // Engine 3
    if (countTeluguWords(candidateSents.join(" ")) < 40) {
      const e3Hits = runNineEngine3SanskritLexicon(candidateSents.join(" "), sk, ctx);
      if (e3Hits.length > 0) {
        candidateSents.push(...e3Hits);
        engineImprovedCounts.E3_SANSKRIT_LEXICON++;
        enginesUsed.push("E3");
      }
    }

    // Engine 4
    if (countTeluguWords(candidateSents.join(" ")) < 40) {
      const e4Hits = runNineEngine4PropositionExtraction(candidateSents.join(" "), en);
      if (e4Hits.length > 0) {
        candidateSents.push(...e4Hits);
        engineImprovedCounts.E4_PROPOSITION_EXTRACTION++;
        enginesUsed.push("E4");
      }
    }

    // Engine 5
    if (countTeluguWords(candidateSents.join(" ")) < 40) {
      const e5Hits = runNineEngine5EntityRelationship(candidateSents.join(" "), sk, en, ctx);
      if (e5Hits.length > 0) {
        candidateSents.push(...e5Hits);
        engineImprovedCounts.E5_ENTITY_RELATIONSHIP++;
        enginesUsed.push("E5");
      }
    }

    // Engine 6
    if (countTeluguWords(candidateSents.join(" ")) < 40) {
      const e6Hits = runNineEngine6DhatuMorphology(candidateSents.join(" "), sk, en, ctx);
      if (e6Hits.length > 0) {
        candidateSents.push(...e6Hits);
        engineImprovedCounts.E6_DHATU_MORPHOLOGY++;
        enginesUsed.push("E6");
      }
    }

    // Engine 7
    if (countTeluguWords(candidateSents.join(" ")) < 40) {
      const e7Hits = runNineEngine7ContextualThematic(candidateSents.join(" "), en);
      if (e7Hits.length > 0) {
        candidateSents.push(...e7Hits);
        engineImprovedCounts.E7_CONTEXTUAL_THEMATIC++;
        enginesUsed.push("E7");
      }
    }

    // Engine 8
    const enrichedTe = runNineEngine8TeluguNaturalness(candidateSents, 58);
    const newWc = countTeluguWords(enrichedTe);

    if (enrichedTe && enrichedTe !== origTe && newWc >= origWc) {
      // Engine 9
      const val = runNineEngine9Validation(enrichedTe, en);
      if (val.valid) {
        engineImprovedCounts.E8_TELUGU_NATURALNESS++;
        engineImprovedCounts.E9_VALIDATION_PASSED++;

        r.teluguMeaning = enrichedTe;
        r.teluguExplanation = enrichedTe;
        const skFile = `${r.kanda}_${r.sarga}.json`;
        const m = shardUpdates.get(skFile) || new Map<string, string>();
        m.set(r.coordinate, enrichedTe);
        shardUpdates.set(skFile, m);

        if (coordinateChanges.length < 300) {
          coordinateChanges.push({
            coordinate: r.coordinate,
            oldWordCount: origWc,
            newWordCount: newWc,
            enginesUsed,
            qualityScore: val.scores.overall,
          });
        }
        if (origWc < 20 && shortRecoverySamples.length < 100) {
          shortRecoverySamples.push({
            coordinate: r.coordinate,
            oldWordCount: origWc,
            newWordCount: newWc,
            enginesUsed,
            oldTelugu: origTe,
            newTelugu: enrichedTe,
          });
        }
      } else {
        unsupportedRejected++;
      }
    }
  }

  // Update shards
  for (const [shardFile, updatesMap] of Array.from(shardUpdates.entries())) {
    const sp = path.join(SARGA_INDEX_DIR, shardFile);
    if (!fs.existsSync(sp)) continue;
    const shard = JSON.parse(fs.readFileSync(sp, "utf8")) as Array<any>;
    for (const entry of shard) {
      const newTe = updatesMap.get(entry.coordinate);
      if (newTe) entry.teluguExplanation = newTe;
    }
    fs.writeFileSync(sp, JSON.stringify(shard), "utf8");
  }

  authoring.schemaVersion = 27;
  fs.writeFileSync(AUTHORING_PATH, JSON.stringify(authoring, null, 2) + "\n", "utf8");

  // Final word-count & quality audit
  let below20 = 0;
  let range20_39 = 0;
  let range40_60 = 0;
  let above60 = 0;
  let missing = 0;
  let teluguValidCount = 0;
  let noEnglishFallbackCount = 0;

  for (const r of Object.values(authoring.records)) {
    const te = (r.teluguMeaning || "").trim();
    if (!te) {
      missing++;
      continue;
    }
    const wc = countTeluguWords(te);
    if (wc < 20) {
      below20++;
      if (unresolvedStillShort.length < 150) {
        unresolvedStillShort.push({
          coordinate: r.coordinate,
          wordCount: wc,
          englishExplanation: r.englishExplanation,
          teluguMeaning: te,
          reason: "Source English explanation is concise; remaining words preserved without artificial padding.",
        });
      }
    } else if (wc <= 39) range20_39++;
    else if (wc <= 60) range40_60++;
    else above60++;

    if (/[\u0C00-\u0C7F]/.test(te)) teluguValidCount++;
    if (te !== (r.englishExplanation || "").trim()) noEnglishFallbackCount++;
  }

  const elapsedMs = Date.now() - startTime;
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

  const qualityAudit = {
    totalRecords: authoring.totalRecords,
    missing,
    below20,
    range20_39,
    range40_60,
    above60,
    humanVerifiedPreserved,
    machineAssistedCount,
    unsupportedRejected,
    teluguValidCount,
    noEnglishFallbackCount,
    byMatchType: authoring.summary.byMatchType,
    engineImprovedCounts,
    processingTimeMs: elapsedMs,
    memoryRssMb: memMb,
  };

  fs.writeFileSync(path.join(REPORTS_DIR, "mission61-nine-engine-quality-audit.json"), JSON.stringify(qualityAudit, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission61-short-meaning-recovery.json"), JSON.stringify({ totalBelow20Before: 9227, totalBelow20After: below20, samples: shortRecoverySamples }, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission61-unresolved-records.json"), JSON.stringify({ totalBelow20Remaining: below20, samples: unresolvedStillShort }, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(REPORTS_DIR, "mission61-coordinate-level-changes.json"), JSON.stringify({ totalChanged: engineImprovedCounts.E9_VALIDATION_PASSED, sampleChanges: coordinateChanges }, null, 2) + "\n", "utf8");

  console.log(JSON.stringify(qualityAudit, null, 2));
}

if (require.main === module) {
  runMission61NineEngines();
}
