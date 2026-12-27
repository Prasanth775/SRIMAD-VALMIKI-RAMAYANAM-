import fs from "node:fs";
import path from "node:path";

export interface LearnedSuffixPrediction {
  pos: "noun" | "verb" | "participle" | "pronoun" | "indeclinable" | "adjective";
  vibhakti?: number;
  lakara?: string;
  confidence: number;
  support: number;
}

interface MasterModelFile {
  version: string;
  suffixTopCandidates?: Record<string, Array<{ tag: string; prob: number; support: number }>>;
  transitionLogProbs?: Record<string, Record<string, number>>;
  suffixModel?: Record<string, { tag: string; confidence: number; support: number }>;
}

let cachedModel: MasterModelFile | null | undefined = undefined;
let learnerEnabled = true;
let minCalibratedConfidence = 0.6;
let minCalibratedSupport = 5;

export function setSanskritLearnerEnabled(enabled: boolean): void {
  learnerEnabled = enabled;
}

export function setLearnerCalibration(minConfidence: number, minSupport: number): void {
  minCalibratedConfidence = minConfidence;
  minCalibratedSupport = minSupport;
}

export function isSanskritLearnerEnabled(): boolean {
  return learnerEnabled;
}

function loadModel(): MasterModelFile | null {
  if (cachedModel !== undefined) return cachedModel;
  try {
    const ultimatePath = path.join(process.cwd(), "data", "sanskrit-model-master", "ultimate_final_sanskrit_model.json");
    if (fs.existsSync(ultimatePath)) {
      cachedModel = JSON.parse(fs.readFileSync(ultimatePath, "utf-8")) as MasterModelFile;
      return cachedModel;
    }
    const masterPath = path.join(process.cwd(), "data", "sanskrit-model-master", "master_sanskrit_model.json");
    if (fs.existsSync(masterPath)) {
      cachedModel = JSON.parse(fs.readFileSync(masterPath, "utf-8")) as MasterModelFile;
      return cachedModel;
    }
    const p26Path = path.join(process.cwd(), "data", "sanskrit-model-phase26", "sanskrit_model.json");
    if (fs.existsSync(p26Path)) {
      cachedModel = JSON.parse(fs.readFileSync(p26Path, "utf-8")) as MasterModelFile;
      return cachedModel;
    }
    cachedModel = null;
    return null;
  } catch {
    cachedModel = null;
    return null;
  }
}

export function predictTopGrammarCandidates(
  normalizedToken: string,
  prevTag = "<START>",
  limit = 3
): LearnedSuffixPrediction[] {
  if (!learnerEnabled || !normalizedToken || normalizedToken.length < 3) return [];
  const model = loadModel();
  if (!model || !model.suffixTopCandidates) return [];

  const cands =
    (normalizedToken.length >= 5 && model.suffixTopCandidates[normalizedToken.slice(-4)]) ||
    (normalizedToken.length >= 4 && model.suffixTopCandidates[normalizedToken.slice(-3)]) ||
    model.suffixTopCandidates[normalizedToken.slice(-2)];
  if (!cands || cands.length === 0) return [];

  const transMap = (model.transitionLogProbs && model.transitionLogProbs[prevTag]) || {};
  const validPos = new Set(["noun", "verb", "participle", "pronoun", "indeclinable", "adjective"]);

  return cands
    .map((c) => {
      const emitLog = Math.log(Math.max(c.prob, 1e-4));
      const transLog = transMap[c.tag] ?? -4.5;
      const score = emitLog + 0.35 * transLog;
      const [posRaw, vibRaw, lakRaw] = c.tag.split("|");
      return { c, score, posRaw, vibRaw, lakRaw };
    })
    .filter((x) => x.posRaw && x.posRaw !== "unknown" && validPos.has(x.posRaw) && x.c.support >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => ({
      pos: x.posRaw as LearnedSuffixPrediction["pos"],
      vibhakti: x.vibRaw && /^\d+$/.test(x.vibRaw) ? Number(x.vibRaw) : undefined,
      lakara: x.lakRaw || undefined,
      confidence: x.c.prob,
      support: x.c.support,
    }));
}

export function predictGrammarFromLearnedModel(
  normalizedToken: string,
  prevTag = "<START>"
): LearnedSuffixPrediction | null {
  if (!learnerEnabled || !normalizedToken || normalizedToken.length < 3) return null;
  const model = loadModel();
  if (!model) return null;

  let chosenTag = "";
  let chosenConf = 0;
  let chosenSupport = 0;

  if (model.suffixTopCandidates) {
    const cands =
      (normalizedToken.length >= 5 && model.suffixTopCandidates[normalizedToken.slice(-4)]) ||
      (normalizedToken.length >= 4 && model.suffixTopCandidates[normalizedToken.slice(-3)]) ||
      model.suffixTopCandidates[normalizedToken.slice(-2)];
    if (!cands || cands.length === 0) return null;

    const transMap = (model.transitionLogProbs && model.transitionLogProbs[prevTag]) || {};
    let best = cands[0];
    let bestScore = -Infinity;
    for (const c of cands) {
      const emitLog = Math.log(Math.max(c.prob, 1e-4));
      const transLog = transMap[c.tag] ?? -4.5;
      const score = emitLog + 0.35 * transLog;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    chosenTag = best.tag;
    chosenConf = best.prob;
    chosenSupport = best.support;
  } else if (model.suffixModel) {
    const entry =
      model.suffixModel[normalizedToken.slice(-3)] ||
      model.suffixModel[normalizedToken.slice(-2)];
    if (!entry) return null;
    chosenTag = entry.tag;
    chosenConf = entry.confidence;
    chosenSupport = entry.support;
  }

  if (!chosenTag || chosenConf < minCalibratedConfidence || chosenSupport < minCalibratedSupport) return null;
  const [posRaw, vibRaw, lakRaw] = chosenTag.split("|");
  if (!posRaw || posRaw === "unknown") return null;

  const validPos = ["noun", "verb", "participle", "pronoun", "indeclinable", "adjective"];
  if (!validPos.includes(posRaw)) return null;

  const vibNum = vibRaw && vibRaw.startsWith("v") ? Number(vibRaw.slice(1)) : 0;
  const lakara = lakRaw && lakRaw !== "none" ? lakRaw : undefined;

  return {
    pos: posRaw as LearnedSuffixPrediction["pos"],
    vibhakti: vibNum >= 1 && vibNum <= 8 ? vibNum : undefined,
    lakara,
    confidence: chosenConf,
    support: chosenSupport,
  };
}
