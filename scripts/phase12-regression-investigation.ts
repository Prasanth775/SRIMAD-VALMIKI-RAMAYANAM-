import fs from "node:fs";
import path from "node:path";
import { KANDA_CORPUS_SPECS } from "../lib/offline-telugu-semantic-engine/corpus-validator";
import { tokenizeSanskritShloka } from "../lib/offline-telugu-semantic-engine/tokenizer";
import { analyzeTokensWithSandhiExpansion } from "../lib/offline-telugu-semantic-engine/morphology-analyzer";
import { assignSyntacticRoles } from "../lib/offline-telugu-semantic-engine/syntactic-roles";
import type { BilingualSemanticRecord, SemanticOutputType } from "../lib/offline-telugu-semantic-engine/types";

const root = process.cwd();
const p10Dir = path.join(root, "backups", "phase11-pre-upgrade", "bilingual");
const p11Dir = path.join(root, "data", "valmiki-bilingual-semantic");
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
  const lostEnCauses: Record<string, number> = {
    ambiguousMultiNominative: 0,
    noMainVerb: 0,
    verbWithoutEnglishMeaning: 0,
    hasParticipleOnly: 0,
    duplicateOrOther: 0,
  };
  const gainedTeSamples: Array<any> = [];
  const lostTeSamples: Array<any> = [];
  const review200: Array<any> = [];

  for (const spec of KANDA_CORPUS_SPECS) {
    const p10Data = JSON.parse(fs.readFileSync(path.join(p10Dir, spec.out), "utf-8"));
    const p11Data = JSON.parse(fs.readFileSync(path.join(p11Dir, spec.out), "utf-8"));

    for (const [coord, p10Rec] of Object.entries(p10Data.records) as Array<[string, BilingualSemanticRecord]>) {
      const p11Rec = p11Data.records[coord] as BilingualSemanticRecord;

      enMatrix[p10Rec.englishOutputType][p11Rec.englishOutputType] += 1;
      teMatrix[p10Rec.teluguOutputType][p11Rec.teluguOutputType] += 1;

      const enLost = p10Rec.englishOutputType !== "UNRECOVERABLE" && p11Rec.englishOutputType === "UNRECOVERABLE";
      const teGained = p10Rec.teluguOutputType === "UNRECOVERABLE" && p11Rec.teluguOutputType !== "UNRECOVERABLE";
      const teLost = p10Rec.teluguOutputType !== "UNRECOVERABLE" && p11Rec.teluguOutputType === "UNRECOVERABLE";

      if (enLost) {
        const analyzed = analyzeTokensWithSandhiExpansion(tokenizeSanskritShloka(p10Rec.sourceSanskrit));
        const roles = assignSyntacticRoles(analyzed);
        if (roles.nominativeCount > 2) lostEnCauses.ambiguousMultiNominative += 1;
        else if (!roles.mainVerb) lostEnCauses.noMainVerb += 1;
        else if (!roles.mainVerb.enMeaning) lostEnCauses.verbWithoutEnglishMeaning += 1;
        else lostEnCauses.duplicateOrOther += 1;
        if (roles.participles.length > 0 && !roles.mainVerb) lostEnCauses.hasParticipleOnly += 1;

        if (lostEnSamples.length < 25) {
          lostEnSamples.push({
            kanda: spec.name,
            coordinate: coord,
            sourceSanskrit: p10Rec.sourceSanskrit,
            p10Type: p10Rec.englishOutputType,
            p10English: p10Rec.englishMeaning,
            nominativeCount: roles.nominativeCount,
            mainVerb: roles.mainVerb?.normalized || null,
            mainVerbRule: roles.mainVerb?.bestMorph?.rule || null,
          });
        }
      }

      if (teGained && gainedTeSamples.length < 25) {
        gainedTeSamples.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: p11Rec.sourceSanskrit,
          p11Type: p11Rec.teluguOutputType,
          p11Telugu: p11Rec.teluguMeaning,
        });
      }
      if (teLost && lostTeSamples.length < 15) {
        lostTeSamples.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: p10Rec.sourceSanskrit,
          p10Type: p10Rec.teluguOutputType,
          p10Telugu: p10Rec.teluguMeaning,
        });
      }

      if (
        review200.length < 220 &&
        (enLost || teGained || p11Rec.englishOutputType === "EXACT_SEMANTIC")
      ) {
        review200.push({
          kanda: spec.name,
          coordinate: coord,
          sourceSanskrit: p11Rec.sourceSanskrit,
          p10English: p10Rec.englishMeaning,
          p10EnglishType: p10Rec.englishOutputType,
          p11English: p11Rec.englishMeaning,
          p11EnglishType: p11Rec.englishOutputType,
          p10Telugu: p10Rec.teluguMeaning,
          p10TeluguType: p10Rec.teluguOutputType,
          p11Telugu: p11Rec.teluguMeaning,
          p11TeluguType: p11Rec.teluguOutputType,
          humanVerifiedEn: p11Rec.englishStatus === "HIGH_CONFIDENCE",
          humanVerifiedTe: p11Rec.teluguStatus === "HIGH_CONFIDENCE",
        });
      }
    }
  }

  const totalEnLost = enMatrix.EXACT_SEMANTIC.UNRECOVERABLE + enMatrix.THEMATIC.UNRECOVERABLE + enMatrix.PARTIAL.UNRECOVERABLE;
  const totalEnGained = enMatrix.UNRECOVERABLE.EXACT_SEMANTIC + enMatrix.UNRECOVERABLE.THEMATIC + enMatrix.UNRECOVERABLE.PARTIAL;
  const totalTeLost = teMatrix.EXACT_SEMANTIC.UNRECOVERABLE + teMatrix.THEMATIC.UNRECOVERABLE + teMatrix.PARTIAL.UNRECOVERABLE;
  const totalTeGained = teMatrix.UNRECOVERABLE.EXACT_SEMANTIC + teMatrix.UNRECOVERABLE.THEMATIC + teMatrix.UNRECOVERABLE.PARTIAL;

  fs.writeFileSync(
    path.join(reportsDir, "phase12_regression_investigation.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        englishTransitionMatrix: enMatrix,
        teluguTransitionMatrix: teMatrix,
        englishSummary: { totalLostToUnrecoverable: totalEnLost, totalGainedFromUnrecoverable: totalEnGained, netDelta: totalEnGained - totalEnLost },
        teluguSummary: { totalLostToUnrecoverable: totalTeLost, totalGainedFromUnrecoverable: totalTeGained, netDelta: totalTeGained - totalTeLost },
        lostEnCauses,
        lostEnSamples,
        gainedTeSamples,
        lostTeSamples,
      },
      null,
      2
    ),
    "utf-8"
  );

  fs.writeFileSync(
    path.join(reportsDir, "phase12_review_200.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: review200.length, samples: review200 }, null, 2),
    "utf-8"
  );

  console.log("PHASE 12 INVESTIGATION COMPLETE");
  console.log("EN summary:", { totalLostToUnrecoverable: totalEnLost, totalGainedFromUnrecoverable: totalEnGained, netDelta: totalEnGained - totalEnLost });
  console.log("TE summary:", { totalLostToUnrecoverable: totalTeLost, totalGainedFromUnrecoverable: totalTeGained, netDelta: totalTeGained - totalTeLost });
  console.log("Lost EN causes:", lostEnCauses);
  console.log("First 5 lost EN:", JSON.stringify(lostEnSamples.slice(0, 5), null, 2));
}

main();
