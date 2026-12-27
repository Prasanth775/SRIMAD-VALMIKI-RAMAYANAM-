import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { loadVerifiedParallelSplits } from "../lib/master-translation-engine/trainer";
import { translateShlokaOfflineBilingual } from "../lib/offline-telugu-semantic-engine/pipeline";
import type { BilingualSemanticRecord, SemanticOutputType } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const p12Dir = path.join(root, "backups", "phase13-pre-upgrade", "bilingual");
const p13Dir = path.join(root, "data", "valmiki-bilingual-semantic");
const reportsDir = path.join(root, "reports");
fs.mkdirSync(reportsDir, { recursive: true });

const TYPES: SemanticOutputType[] = ["EXACT_SEMANTIC", "THEMATIC", "PARTIAL", "UNRECOVERABLE"];

function makeMatrix() {
  const m: Record<string, Record<string, number>> = {};
  for (const a of TYPES) {
    m[a] = {};
    for (const b of TYPES) m[a][b] = 0;
  }
  return m;
}

function main() {
  const enMatrix = makeMatrix();
  const teMatrix = makeMatrix();
  const lostEnSamples: Array<any> = [];
  const lostTeSamples: Array<any> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p12 = JSON.parse(fs.readFileSync(path.join(p12Dir, spec.out), "utf-8"));
    const p13 = JSON.parse(fs.readFileSync(path.join(p13Dir, spec.out), "utf-8"));

    for (const [coord, r12] of Object.entries(p12.records) as Array<[string, BilingualSemanticRecord]>) {
      const r13 = p13.records[coord] as BilingualSemanticRecord;
      enMatrix[r12.englishOutputType][r13.englishOutputType] += 1;
      teMatrix[r12.teluguOutputType][r13.teluguOutputType] += 1;

      if (r12.englishOutputType !== "UNRECOVERABLE" && r13.englishOutputType === "UNRECOVERABLE" && lostEnSamples.length < 25) {
        lostEnSamples.push({
          coordinate: coord,
          sourceSanskrit: r12.sourceSanskrit,
          p12Type: r12.englishOutputType,
          p12Meaning: r12.englishMeaning,
        });
      }
      if (r12.teluguOutputType !== "UNRECOVERABLE" && r13.teluguOutputType === "UNRECOVERABLE" && lostTeSamples.length < 25) {
        lostTeSamples.push({
          coordinate: coord,
          sourceSanskrit: r12.sourceSanskrit,
          p12Type: r12.teluguOutputType,
          p12Meaning: r12.teluguMeaning,
        });
      }
    }
  }

  // Audit all 11,005 entries in phase13_lexical_kb.json
  const kb = JSON.parse(fs.readFileSync(path.join(root, "data", "knowledge-base", "phase13_lexical_kb.json"), "utf-8"));
  const seenNorm = new Set<string>();
  let duplicateNormalized = 0;
  let verifiedLexical = 0;
  let inferredRuleOrStatistical = 0;
  let missingEnglish = 0;
  let missingTelugu = 0;
  for (const e of kb.entries) {
    if (seenNorm.has(e.normalizedForm)) duplicateNormalized += 1;
    seenNorm.add(e.normalizedForm);
    if (e.sourceEvidence === "telugu_epic_lexicon" || e.sourceEvidence === "local_verified_lexicon") verifiedLexical += 1;
    else inferredRuleOrStatistical += 1;
    if (!e.enMeanings || e.enMeanings.length === 0) missingEnglish += 1;
    if (!e.teMeanings || e.teMeanings.length === 0) missingTelugu += 1;
  }

  // Inspect held-out negation misses
  const enHeld = loadVerifiedParallelSplits(root, "en").heldOut;
  const negMisses: Array<any> = [];
  for (const pair of enHeld) {
    if (/\b(not|no|never|neither|nor|without)\b/i.test(pair.target)) {
      const res = translateShlokaOfflineBilingual({
        input: {
          kaanda: pair.kaanda,
          kandaName: `Kanda ${pair.kaanda}`,
          sarga: Number(pair.coordinate.split(".")[1] || 1),
          shloka: Number(pair.coordinate.split(".")[2] || 1),
          coordinate: pair.coordinate,
          sourceSanskrit: pair.sanskrit,
        },
        sargaContext: null,
      });
      negMisses.push({
        coordinate: pair.coordinate,
        sanskrit: pair.sanskrit,
        referenceEn: pair.target,
        predEn: res.bilingualRecord.englishMeaning,
        predTe: res.bilingualRecord.teluguMeaning,
      });
    }
  }

  fs.writeFileSync(
    path.join(reportsDir, "phase14_comparison_and_kb_audit.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishTransitionMatrix: enMatrix,
        teluguTransitionMatrix: teMatrix,
        lexicalKbAudit: {
          totalEntries: kb.entries.length,
          duplicateNormalized,
          verifiedLexical,
          inferredRuleOrStatistical,
          missingEnglish,
          missingTelugu,
        },
        heldOutNegationCases: negMisses,
        lostEnSamples: lostEnSamples.slice(0, 10),
        lostTeSamples: lostTeSamples.slice(0, 10),
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("PHASE 14 COMPARISON & KB AUDIT COMPLETE");
  console.log("EN lost:", enMatrix.EXACT_SEMANTIC.UNRECOVERABLE + enMatrix.THEMATIC.UNRECOVERABLE + enMatrix.PARTIAL.UNRECOVERABLE, "gained:", enMatrix.UNRECOVERABLE.EXACT_SEMANTIC + enMatrix.UNRECOVERABLE.THEMATIC + enMatrix.UNRECOVERABLE.PARTIAL);
  console.log("TE lost:", teMatrix.EXACT_SEMANTIC.UNRECOVERABLE + teMatrix.THEMATIC.UNRECOVERABLE + teMatrix.PARTIAL.UNRECOVERABLE, "gained:", teMatrix.UNRECOVERABLE.EXACT_SEMANTIC + teMatrix.UNRECOVERABLE.THEMATIC + teMatrix.UNRECOVERABLE.PARTIAL);
  console.log("KB:", { total: kb.entries.length, verifiedLexical, inferredRuleOrStatistical, missingEnglish, missingTelugu, duplicateNormalized });
  console.log("HeldOut Neg Cases:", JSON.stringify(negMisses, null, 2));
}

main();
