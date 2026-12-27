import fs from "node:fs";
import path from "node:path";
import { lookupVerifiedShloka } from "../lib/grounding/shloka-verification-engine";
import { tokenizeSanskritShloka } from "../lib/translation/local-sanskrit-nlp";
import { getShlokaTatparya } from "../lib/tatparya/tatparya-store";

interface ParallelSample {
  coordinate: string;
  sanskrit: string;
  en: string;
  te: string;
  status: "VERIFIED" | "NEEDS_REVIEW";
}

function tokenizeTarget(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:"'()\[\]—–।॥]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "shloka-tatparya", "manifest.json"), "utf-8")
  );

  const pairs: ParallelSample[] = [];
  for (let k = 1; k <= 7; k++) {
    const enPack = JSON.parse(
      fs.readFileSync(
        path.join(
          process.cwd(),
          "data",
          "shloka-tatparya",
          "en",
          fs.readdirSync(path.join(process.cwd(), "data", "shloka-tatparya", "en")).find((f) => f.startsWith(`${k}_`))!
        ),
        "utf-8"
      )
    );
    for (const [coord, rec] of Object.entries(enPack.records) as Array<[string, any]>) {
      if (rec.status === "VERIFIED" || rec.status === "NEEDS_REVIEW") {
        const teRec = getShlokaTatparya(rec.kanda, rec.sarga, rec.shloka, "te");
        const skt = lookupVerifiedShloka(rec.kanda, rec.sarg ?? rec.sarga, rec.shloka)?.originalSanskrit || "";
        if (skt && rec.tatparya && teRec.tatparya) {
          pairs.push({
            coordinate: coord,
            sanskrit: skt,
            en: rec.tatparya,
            te: teRec.tatparya,
            status: rec.status,
          });
        }
      }
    }
  }

  // Deterministic disjoint 80/20 split (every 5th record held out for validation, 0 overlap)
  const trainSet: ParallelSample[] = [];
  const valSet: ParallelSample[] = [];
  pairs.forEach((p, idx) => {
    if (idx % 5 === 4) valSet.push(p);
    else trainSet.push(p);
  });

  // Verify 0 overlap
  const trainCoords = new Set(trainSet.map((p) => p.coordinate));
  const overlap = valSet.filter((p) => trainCoords.has(p.coordinate)).length;
  if (overlap !== 0) throw new Error(`Train/Val overlap detected: ${overlap}`);

  // Train statistical co-occurrence alignment tables (IBM Model 1 style) on trainSet only
  const enCooc = new Map<string, Map<string, number>>();
  const teCooc = new Map<string, Map<string, number>>();
  const sktCounts = new Map<string, number>();

  for (const row of trainSet) {
    const sktToks = Array.from(new Set(tokenizeSanskritShloka(row.sanskrit)));
    const enToks = Array.from(new Set(tokenizeTarget(row.en)));
    const teToks = Array.from(new Set(tokenizeTarget(row.te)));

    for (const s of sktToks) {
      sktCounts.set(s, (sktCounts.get(s) || 0) + 1);
      if (!enCooc.has(s)) enCooc.set(s, new Map());
      if (!teCooc.has(s)) teCooc.set(s, new Map());
      const eMap = enCooc.get(s)!;
      const tMap = teCooc.get(s)!;
      for (const e of enToks) eMap.set(e, (eMap.get(e) || 0) + 1);
      for (const t of teToks) tMap.set(t, (tMap.get(t) || 0) + 1);
    }
  }

  const enModel: Record<string, Array<{ target: string; prob: number }>> = {};
  const teModel: Record<string, Array<{ target: string; prob: number }>> = {};
  for (const [s, cnt] of Array.from(sktCounts.entries())) {
    enModel[s] = Array.from(enCooc.get(s)!.entries())
      .map(([target, c]) => ({ target, prob: Number((c / cnt).toFixed(4)) }))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, 5);
    teModel[s] = Array.from(teCooc.get(s)!.entries())
      .map(([target, c]) => ({ target, prob: Number((c / cnt).toFixed(4)) }))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, 5);
  }

  // Evaluate on held-out valSet
  let enHits = 0;
  let teHits = 0;
  let valTokensTotal = 0;
  let valTokensKnown = 0;

  for (const v of valSet) {
    const sktToks = tokenizeSanskritShloka(v.sanskrit);
    const refEn = new Set(tokenizeTarget(v.en));
    const refTe = new Set(tokenizeTarget(v.te));
    let verseEnHit = false;
    let verseTeHit = false;

    for (const s of sktToks) {
      valTokensTotal++;
      if (enModel[s]) {
        valTokensKnown++;
        if (enModel[s].some((p) => refEn.has(p.target))) verseEnHit = true;
      }
      if (teModel[s]) {
        if (teModel[s].some((p) => refTe.has(p.target))) verseTeHit = true;
      }
    }
    if (verseEnHit) enHits++;
    if (verseTeHit) teHits++;
  }

  const modelDir = path.join(process.cwd(), "data", "tatparya-model");
  fs.mkdirSync(modelDir, { recursive: true });
  const checkpoint = {
    modelType: "statistical_ibm1_lexical_alignment",
    note: "Trained locally on disjoint verified Tatparya pairs; NOT a neural seq2seq model.",
    trainedAt: new Date().toISOString(),
    trainCount: trainSet.length,
    validationCount: valSet.length,
    trainValOverlap: overlap,
    vocabularySize: Object.keys(enModel).length,
    enAlignments: enModel,
    teAlignments: teModel,
  };
  fs.writeFileSync(path.join(modelDir, "checkpoint.json"), JSON.stringify(checkpoint, null, 2), "utf-8");

  const evalReport = {
    evaluatedAt: new Date().toISOString(),
    modelType: checkpoint.modelType,
    corpusTotalUnique: manifest.totalUniqueCoordinates,
    trainCount: trainSet.length,
    validationCount: valSet.length,
    trainValOverlap: overlap,
    heldOutTokenCoveragePercent: Number(((valTokensKnown / Math.max(1, valTokensTotal)) * 100).toFixed(2)),
    heldOutEnLexicalHitRatePercent: Number(((enHits / Math.max(1, valSet.length)) * 100).toFixed(2)),
    heldOutTeLexicalHitRatePercent: Number(((teHits / Math.max(1, valSet.length)) * 100).toFixed(2)),
    honestLimitation:
      "64 training verses cover only a tiny fraction of the 74,074 unique Sanskrit tokens across 22,681 shlokas; statistical lexical alignment cannot reliably generate complete Tatparya for unseen verses without external parallel corpora or a pretrained Sanskrit NMT model.",
  };
  fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "reports", "tatparya_model_eval.json"), JSON.stringify(evalReport, null, 2), "utf-8");
  console.log("MODEL EVAL:", JSON.stringify(evalReport, null, 2));
}

main();
