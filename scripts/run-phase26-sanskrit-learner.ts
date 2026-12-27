import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { KANDA_CORPUS_SPECS, loadAndValidateOriginalCorpus } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { splitShlokaIntoHalves, tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import { reconstructShlokaMeaning } from "../lib/offline-telugu-semantic-engine/meaning-reconstructor";
import type { ValidatedShlokaInput } from "../lib/offline-telugu-semantic-engine/types";

const ROOT = process.cwd();
const CORPUS_OUT_DIR = path.join(ROOT, "data", "sanskrit-learning-corpus-phase26");
const MODEL_OUT_DIR = path.join(ROOT, "data", "sanskrit-model-phase26");
const SEM_OUT_DIR = path.join(ROOT, "data", "sanskrit-semantic-representations-phase26");
const R26_DIR = path.join(ROOT, "reports", "phase26");

function sha256Text(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function main() {
  const startMs = Date.now();
  console.log("=== PHASE 26 (A-D): SANSKRIT LEARNING CORPUS, MODEL TRAINING & EVALUATION ===");
  fs.mkdirSync(CORPUS_OUT_DIR, { recursive: true });
  fs.mkdirSync(MODEL_OUT_DIR, { recursive: true });
  fs.mkdirSync(SEM_OUT_DIR, { recursive: true });
  fs.mkdirSync(R26_DIR, { recursive: true });

  const { shlokasByKanda } = loadAndValidateOriginalCorpus(ROOT);

  const trainItems: ValidatedShlokaInput[] = [];
  const valItems: ValidatedShlokaInput[] = [];
  const testItems: ValidatedShlokaInput[] = [];

  const trainTexts = new Set<string>();
  const valTexts = new Set<string>();
  const testTexts = new Set<string>();
  const trainCoords = new Set<string>();
  const valCoords = new Set<string>();
  const testCoords = new Set<string>();

  let globalIdx = 0;
  for (const spec of KANDA_CORPUS_SPECS) {
    const list = shlokasByKanda.get(spec.kaanda) || [];
    for (const item of list) {
      const normText = item.sourceSanskrit.trim();
      const bucket = globalIdx % 10;
      globalIdx++;
      // Prevent identical shloka text leakage across splits
      if (valTexts.has(normText)) {
        valItems.push(item);
        valCoords.add(item.coordinate);
      } else if (testTexts.has(normText)) {
        testItems.push(item);
        testCoords.add(item.coordinate);
      } else if (bucket === 8 && !trainTexts.has(normText)) {
        valItems.push(item);
        valTexts.add(normText);
        valCoords.add(item.coordinate);
      } else if (bucket === 9 && !trainTexts.has(normText)) {
        testItems.push(item);
        testTexts.add(normText);
        testCoords.add(item.coordinate);
      } else {
        trainItems.push(item);
        trainTexts.add(normText);
        trainCoords.add(item.coordinate);
      }
    }
  }

  // Verify zero coordinate or text leakage
  let coordOverlap = 0;
  testCoords.forEach((c) => {
    if (trainCoords.has(c) || valCoords.has(c)) coordOverlap++;
  });
  valCoords.forEach((c) => {
    if (trainCoords.has(c)) coordOverlap++;
  });

  let textOverlap = 0;
  testTexts.forEach((t) => {
    if (trainTexts.has(t) || valTexts.has(t)) textOverlap++;
  });
  valTexts.forEach((t) => {
    if (trainTexts.has(t)) textOverlap++;
  });

  // PHASE B: Train statistical suffix -> (pos, vibhakti, lakara) and context transition models strictly on TRAIN split
  const suffixStats = new Map<string, Map<string, number>>();
  const bigramTagStats = new Map<string, Map<string, number>>();
  const knownTrainVocab = new Set<string>();
  let trainTokensTotal = 0;

  for (const item of trainItems) {
    const tokens = tokenizeSanskritShloka(item.sourceSanskrit);
    const analyzed = analyzeTokensWithSandhiExpansion(tokens);
    let prevTag = "<START>";
    for (const tok of analyzed) {
      trainTokensTotal++;
      if (tok.isKnown) knownTrainVocab.add(tok.normalized);
      const pos = tok.bestMorph?.pos || "unknown";
      const vib = tok.bestMorph?.vibhakti ?? 0;
      const lak = tok.bestMorph?.lakara || "none";
      const tag = `${pos}|v${vib}|${lak}`;

      if (!bigramTagStats.has(prevTag)) bigramTagStats.set(prevTag, new Map());
      bigramTagStats.get(prevTag)!.set(tag, (bigramTagStats.get(prevTag)!.get(tag) || 0) + 1);
      prevTag = tag;

      if (tok.bestMorph && tok.normalized.length >= 3) {
        for (const len of [2, 3]) {
          const suf = tok.normalized.slice(-len);
          if (!suffixStats.has(suf)) suffixStats.set(suf, new Map());
          suffixStats.get(suf)!.set(tag, (suffixStats.get(suf)!.get(tag) || 0) + 1);
        }
      }
    }
  }

  // Collapse suffixStats into deterministic top prediction per suffix
  const suffixModel: Record<string, { tag: string; confidence: number; support: number }> = {};
  suffixStats.forEach((counts, suf) => {
    let bestTag = "";
    let bestCount = 0;
    let total = 0;
    counts.forEach((c, tag) => {
      total += c;
      if (c > bestCount) {
        bestCount = c;
        bestTag = tag;
      }
    });
    if (total >= 5 && bestTag) {
      suffixModel[suf] = {
        tag: bestTag,
        confidence: Number((bestCount / total).toFixed(3)),
        support: total,
      };
    }
  });

  // PHASE C: Evaluate learned Sanskrit model on held-out TEST split (unseen shlokas & unseen tokens)
  let testTokensTotal = 0;
  let unseenTokensTotal = 0;
  let unseenTokensPredicted = 0;
  let unseenPosCorrect = 0;
  let unseenVibCorrect = 0;
  let testSandhiCount = 0;
  let testCompoundCount = 0;
  let testVerbOrPartCount = 0;
  let testSubjObjLinked = 0;

  for (const item of testItems) {
    const tokens = tokenizeSanskritShloka(item.sourceSanskrit);
    const analyzed = analyzeTokensWithSandhiExpansion(tokens);
    const roles = assignSyntacticRoles(analyzed);
    if ((roles.agent || roles.subject) && (roles.mainVerb || roles.participles.length > 0)) {
      testSubjObjLinked++;
    }

    for (const tok of analyzed) {
      testTokensTotal++;
      if (tok.sandhi.sandhiType !== "none") testSandhiCount++;
      if (tok.samasa.isCompound) testCompoundCount++;
      if (tok.bestMorph?.pos === "verb" || tok.bestMorph?.pos === "participle") testVerbOrPartCount++;

      if (!knownTrainVocab.has(tok.normalized) && tok.normalized.length >= 3) {
        unseenTokensTotal++;
        const pred = suffixModel[tok.normalized.slice(-3)] || suffixModel[tok.normalized.slice(-2)];
        if (pred && tok.bestMorph) {
          unseenTokensPredicted++;
          const [predPos, predVibStr] = pred.tag.split("|");
          if (predPos === tok.bestMorph.pos) unseenPosCorrect++;
          if (predVibStr === `v${tok.bestMorph.vibhakti ?? 0}`) unseenVibCorrect++;
        }
      }
    }
  }

  // Save trained Sanskrit model artifact
  fs.writeFileSync(
    path.join(MODEL_OUT_DIR, "sanskrit_model.json"),
    JSON.stringify(
      {
        version: "phase26-sanskrit-v1",
        generatedAt: new Date().toISOString(),
        trainShlokas: trainItems.length,
        valShlokas: valItems.length,
        testShlokas: testItems.length,
        trainTokensTotal,
        knownTrainVocabSize: knownTrainVocab.size,
        suffixRuleCount: Object.keys(suffixModel).length,
        suffixModel,
      },
      null,
      2
    )
  );

  // PHASE A & D: Write structured Sanskrit Learning Corpus + Semantic Representations for all 22,681 shlokas
  let totalRepresentations = 0;
  let withSubject = 0;
  let withAction = 0;
  let withObject = 0;
  let withModifiers = 0;

  for (const spec of KANDA_CORPUS_SPECS) {
    const shlokas = shlokasByKanda.get(spec.kaanda) || [];
    const learningRecords: Record<string, unknown> = {};
    const semRecords: Record<string, unknown> = {};

    for (const item of shlokas) {
      const { firstHalf, secondHalf } = splitShlokaIntoHalves(item.sourceSanskrit);
      const tokens = tokenizeSanskritShloka(item.sourceSanskrit);
      const analyzed = analyzeTokensWithSandhiExpansion(tokens);
      const roles = assignSyntacticRoles(analyzed);
      const rec = reconstructShlokaMeaning({ tokens: analyzed, roles, context: null });

      totalRepresentations++;
      if (rec.actorEn || rec.actorTe) withSubject++;
      if (rec.actionEn || rec.actionTe || rec.participleEn || rec.participleTe) withAction++;
      if (rec.objectEn || rec.objectTe) withObject++;
      if (roles.modifiers.length > 0) withModifiers++;

      learningRecords[item.coordinate] = {
        coordinate: item.coordinate,
        kaanda: item.kaanda,
        sarga: item.sarga,
        shloka: item.shloka,
        sourceSanskrit: item.sourceSanskrit,
        sourceHash: sha256Text(item.sourceSanskrit),
        firstHalfCount: firstHalf.length,
        secondHalfCount: secondHalf.length,
        tokens: analyzed.map((t) => ({
          surface: t.surface,
          normalized: t.normalized,
          sandhi: t.sandhi.parts,
          samasa: t.samasa.isCompound ? t.samasa.samasaType : "none",
          pos: t.bestMorph?.pos || "unknown",
          vibhakti: t.bestMorph?.vibhakti ?? null,
          lakara: t.bestMorph?.lakara || null,
          dhatu: t.bestMorph?.dhatu || null,
          evidenceLevel: t.evidenceLevel,
        })),
        anvayaOrder: rec.anvayaOrder,
      };

      semRecords[item.coordinate] = {
        coordinate: item.coordinate,
        mood: rec.mood,
        actor: rec.actorTe || rec.actorEn || null,
        action: rec.actionTe || rec.actionEn || rec.participleTe || rec.participleEn || null,
        object: rec.objectTe || rec.objectEn || null,
        location: rec.locationTe || rec.locationEn || null,
        time: rec.timeTe || rec.timeEn || null,
        negated: rec.negated,
        clauses: rec.clauses?.length || 0,
        knownRatio: Number(rec.knownRatio.toFixed(3)),
      };
    }

    fs.writeFileSync(
      path.join(CORPUS_OUT_DIR, spec.out),
      JSON.stringify({ kanda: spec.kaanda, totalRecords: shlokas.length, records: learningRecords })
    );
    fs.writeFileSync(
      path.join(SEM_OUT_DIR, spec.out),
      JSON.stringify({ kanda: spec.kaanda, totalRecords: shlokas.length, records: semRecords })
    );
  }

  const elapsedMs = Date.now() - startMs;

  fs.writeFileSync(
    path.join(R26_DIR, "phase26_leakage_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        trainCount: trainItems.length,
        valCount: valItems.length,
        testCount: testItems.length,
        coordinateOverlap: coordOverlap,
        identicalTextOverlap: textOverlap,
        leakageFree: coordOverlap === 0 && textOverlap === 0,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(R26_DIR, "phase26_sanskrit_learning_eval.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        elapsedMs,
        testShlokas: testItems.length,
        testTokensTotal,
        unseenTokensTotal,
        unseenTokensPredicted,
        unseenPosAccuracyPercent: unseenTokensPredicted ? Number(((unseenPosCorrect / unseenTokensPredicted) * 100).toFixed(2)) : 0,
        unseenVibhaktiAccuracyPercent: unseenTokensPredicted ? Number(((unseenVibCorrect / unseenTokensPredicted) * 100).toFixed(2)) : 0,
        testSandhiTokens: testSandhiCount,
        testCompoundTokens: testCompoundCount,
        testVerbOrParticipleTokens: testVerbOrPartCount,
        testSubjectPredicateLinkedShlokas: testSubjObjLinked,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(R26_DIR, "phase26_semantic_representation_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalRepresentations,
        withSubject,
        withAction,
        withObject,
        withModifiers,
      },
      null,
      2
    )
  );

  console.log(`Elapsed: ${elapsedMs}ms | Splits: train=${trainItems.length}, val=${valItems.length}, test=${testItems.length} | leakage=${coordOverlap}/${textOverlap}`);
  console.log(`Test unseen tokens: ${unseenTokensPredicted}/${unseenTokensTotal} predicted | POS acc=${unseenTokensPredicted ? ((unseenPosCorrect / unseenTokensPredicted) * 100).toFixed(2) : 0}% | Vib acc=${unseenTokensPredicted ? ((unseenVibCorrect / unseenTokensPredicted) * 100).toFixed(2) : 0}%`);
}

main();
