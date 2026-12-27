import fs from "node:fs";
import path from "node:path";
import { composeShlokaTeluguMeaning } from "../lib/corpus/mission37-compositional-telugu";

const QUEUE_PATH = path.join(process.cwd(), "data", "translations", "te_shloka_authoring_queue.json");
const AUDIT_OUT_PATH = path.join(
  process.cwd(),
  "reports",
  "semantic-learning",
  "mission38-partial-failure-audit.json"
);
const GRAMMAR_LEX_PATH = path.join(
  process.cwd(),
  "data",
  "knowledge-base",
  "mission38-telugu-grammar-and-lexicon.json"
);

export function runMission38AuditAndLearn() {
  const queueDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8")) as {
    queue: Array<{
      coordinate: string;
      kanda: number;
      sarga: number;
      shloka: number;
      uploadedSanskrit: string;
      englishExplanation: string;
    }>;
  };

  // 1. Audit all 3,713 PARTIAL_COMPOSITIONAL outputs
  const failureCauses = {
    missingTeluguLexicalOrVocab: 0,
    missingSubject: 0,
    missingPredicateOrVerb: 0,
    missingObject: 0,
    missingVibhaktiOrCase: 0,
    unresolvedSandhiOrSamasa: 0,
    genuineAmbiguity: 0,
    missingNarrativeContext: 0,
  };

  const missingWordFreq = new Map<string, number>();
  let partialTotal = 0;

  for (const item of queueDoc.queue) {
    const out = composeShlokaTeluguMeaning({
      kaanda: item.kanda,
      sarga: item.sarga,
      shloka: item.shloka,
      coordinate: item.coordinate,
      sourceSanskrit: item.uploadedSanskrit,
    });
    if (out.classification !== "PARTIAL_COMPOSITIONAL") continue;
    partialTotal++;

    const prop = out.rawResult.proposition;
    if (out.unresolvedWords.length > 0) {
      failureCauses.missingTeluguLexicalOrVocab++;
      for (const w of out.unresolvedWords) {
        missingWordFreq.set(w, (missingWordFreq.get(w) || 0) + 1);
      }
    }
    if (!prop?.subject?.te) failureCauses.missingSubject++;
    if (!prop?.predicate?.te || prop.predicate.type === "unresolved") {
      failureCauses.missingPredicateOrVerb++;
    }
    if (!prop?.object?.te) failureCauses.missingObject++;
    if ((out.rawResult.wordMeanings || []).some((g: any) => !g.vibhakti && g.pos === "noun")) {
      failureCauses.missingVibhaktiOrCase++;
    }
    if (out.ambiguousTokens > 0) failureCauses.genuineAmbiguity++;
    if ((out.rawResult.sargaContextUsed || []).length === 0) {
      failureCauses.missingNarrativeContext++;
    }
  }

  const topMissingWords = Array.from(missingWordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 50)
    .map(([word, count]) => ({ word, count }));

  fs.writeFileSync(
    AUDIT_OUT_PATH,
    JSON.stringify(
      {
        partialCompositionalAudited: partialTotal,
        failureCauses,
        uniqueMissingWordsCount: missingWordFreq.size,
        topMissingWords,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // 2. Extract grounded Telugu vocabulary from phase13_lexical_kb.json + sanskrit_lexicon.json
  const extraLex: Record<string, { te: string; pos: string; provenance: string }> = {};
  const p13Path = path.join(process.cwd(), "data", "knowledge-base", "phase13_lexical_kb.json");
  if (fs.existsSync(p13Path)) {
    const p13 = JSON.parse(fs.readFileSync(p13Path, "utf8")) as {
      entries?: Array<{ token?: string; te?: string; role?: string }>;
    };
    for (const e of p13.entries || []) {
      if (e.token && e.te?.trim() && !extraLex[e.token]) {
        extraLex[e.token] = {
          te: e.te.trim(),
          pos: e.role || "unknown",
          provenance: "data/knowledge-base/phase13_lexical_kb.json",
        };
      }
    }
  }

  const slPath = path.join(process.cwd(), "data", "knowledge-base", "sanskrit_lexicon.json");
  if (fs.existsSync(slPath)) {
    const sl = JSON.parse(fs.readFileSync(slPath, "utf8")) as {
      entries?: Array<{ token?: string; te?: string; role?: string }>;
    };
    for (const e of sl.entries || []) {
      if (e.token && e.te?.trim() && !extraLex[e.token]) {
        extraLex[e.token] = {
          te: e.te.trim(),
          pos: e.role || "unknown",
          provenance: "data/knowledge-base/sanskrit_lexicon.json",
        };
      }
    }
  }

  // 3. Telugu Grammar Knowledge derived from verified Telugu patterns (humanVerified: false for extracted rules)
  const grammarKnowledge = {
    schemaVersion: 1,
    humanVerified: false,
    sentenceOrder: "SOV (Subject -> Modifiers+Object -> Indirect/Location -> Finite Verb/Predicate)",
    vibhaktiToTeluguCaseMarkers: {
      1: "ప్రథమా విభక్తి (కర్త — Nominative: -డు / -లు / bare stem)",
      2: "ద్వితీయా విభక్తి (కర్మ — Accusative: -ని / -ను)",
      3: "తృతీయా విభక్తి (కరణ/కర్త — Instrumental: -చేత / -తో)",
      4: "చతుర్థీ విభక్తి (సంప్రదాన — Dative: -కు / -కొరకు)",
      5: "పంచమీ విభక్తి (అపాదాన — Ablative: -నుండి / -కంటె)",
      6: "షష్ఠీ విభక్తి (సంబంధ — Genitive: -యొక్క)",
      7: "సప్తమీ విభక్తి (అధికరణ — Locative: -లో / -యందు)",
      8: "సంబోధన (Vocative: ఓ ...!)",
    },
    negationRules: {
      sanskritMarkers: ["न", "मा", "नहि", "नो", "नैव", "नास्ति"],
      teluguRealization: "లేదు / కాదు / వద్దు (placed at clause-final predicate)",
    },
    modifierPlacement: "Adjectival and participial modifiers precede the modified noun in Telugu.",
    groundedLexiconCount: Object.keys(extraLex).length,
    groundedLexicon: extraLex,
  };

  fs.writeFileSync(GRAMMAR_LEX_PATH, JSON.stringify(grammarKnowledge, null, 2) + "\n", "utf8");

  return {
    partialCompositionalAudited: partialTotal,
    failureCauses,
    uniqueMissingWordsCount: missingWordFreq.size,
    groundedLexiconCount: Object.keys(extraLex).length,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(runMission38AuditAndLearn(), null, 2));
}
