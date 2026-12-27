import fs from "node:fs";
import path from "node:path";
import { tokenizeSanskritShloka } from "../lib/translation/local-sanskrit-nlp";
import { analyzeTokenCandidates } from "../lib/sanskrit-engine/morphology-candidates";
import { detectUpasargaPrefix, resolveEpithetOrName } from "../lib/sanskrit-engine/semantic-representation";

const KANDA_SPECS = [
  { kandaNumber: 1, file: "1_balakanda.json" },
  { kandaNumber: 2, file: "2_ayodhyakanda.json" },
  { kandaNumber: 3, file: "3_aranyakanda.json" },
  { kandaNumber: 4, file: "4_kishkindhakanda.json" },
  { kandaNumber: 5, file: "5_sundarakanda.json" },
  { kandaNumber: 6, file: "6_yudhhakanda.json" },
  { kandaNumber: 7, file: "7_uttarakanda.json" },
];

function main() {
  const checkpointPath = path.join(process.cwd(), "data", "tatparya-model", "checkpoint.json");
  const checkpoint = fs.existsSync(checkpointPath)
    ? JSON.parse(fs.readFileSync(checkpointPath, "utf-8"))
    : { enAlignments: {}, teAlignments: {} };

  const tokenFreq = new Map<string, number>();
  const sampleCoords = new Map<string, string[]>();

  for (const spec of KANDA_SPECS) {
    const rows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", spec.file), "utf-8")
    ) as Array<{ kaanda: number | string; sarg: number; shloka: number; text: string }>;
    const seen = new Set<string>();
    for (const r of rows) {
      const coord = `${spec.kandaNumber}.${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      for (const tok of tokenizeSanskritShloka(r.text || "")) {
        const norm = tok.normalize("NFC");
        tokenFreq.set(norm, (tokenFreq.get(norm) || 0) + 1);
        const list = sampleCoords.get(norm) || [];
        if (list.length < 3) {
          list.push(coord);
          sampleCoords.set(norm, list);
        }
      }
    }
  }

  let verifiedCount = 0;
  let contextualCandidateCount = 0;
  let grammaticalOnlyCount = 0;
  let unknownCount = 0;

  const nodes = Array.from(tokenFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([norm, freq]) => {
      const u = analyzeTokenCandidates(norm);
      const epithet = resolveEpithetOrName(norm);
      const upasarga = detectUpasargaPrefix(norm);
      const enCandidates: Array<{ meaning: string; source: string; confidence: number; status: string }> = [];
      const teCandidates: Array<{ meaning: string; source: string; confidence: number; status: string }> = [];

      if (u.englishMeaning) {
        enCandidates.push({
          meaning: u.englishMeaning,
          source: u.meaningSource || "local_sanskrit_lexicon",
          confidence: 0.9,
          status: "VERIFIED",
        });
      }
      if (u.teluguMeaning) {
        teCandidates.push({
          meaning: u.teluguMeaning,
          source: u.meaningSource || "local_sanskrit_lexicon",
          confidence: 0.9,
          status: "VERIFIED",
        });
      }
      if (epithet) {
        enCandidates.push({
          meaning: epithet.en,
          source: epithet.source,
          confidence: 0.92,
          status: "VERIFIED",
        });
        teCandidates.push({
          meaning: epithet.te,
          source: epithet.source,
          confidence: 0.92,
          status: "VERIFIED",
        });
      }

      const statEn = checkpoint.enAlignments?.[norm];
      if (Array.isArray(statEn) && statEn.length > 0 && statEn[0].prob >= 0.5) {
        enCandidates.push({
          meaning: statEn[0].target,
          source: "statistical_ibm1_alignment",
          confidence: statEn[0].prob,
          status: "CONTEXTUAL_CANDIDATE",
        });
      }
      const statTe = checkpoint.teAlignments?.[norm];
      if (Array.isArray(statTe) && statTe.length > 0 && statTe[0].prob >= 0.5) {
        teCandidates.push({
          meaning: statTe[0].target,
          source: "statistical_ibm1_alignment",
          confidence: statTe[0].prob,
          status: "CONTEXTUAL_CANDIDATE",
        });
      }

      const hasVerified = enCandidates.some((c) => c.status === "VERIFIED") || teCandidates.some((c) => c.status === "VERIFIED");
      const hasContextual = enCandidates.length > 0 || teCandidates.length > 0;
      const hasGrammar = u.morphCandidates.length > 0 || u.sandhiCandidates.length > 0;

      const verificationStatus = hasVerified
        ? "VERIFIED"
        : hasContextual
          ? "CONTEXTUAL_CANDIDATE"
          : hasGrammar
            ? "GRAMMATICAL_ONLY"
            : "UNKNOWN";

      if (verificationStatus === "VERIFIED") verifiedCount++;
      else if (verificationStatus === "CONTEXTUAL_CANDIDATE") contextualCandidateCount++;
      else if (verificationStatus === "GRAMMATICAL_ONLY") grammaticalOnlyCount++;
      else unknownCount++;

      return {
        originalForm: norm,
        frequency: freq,
        lemmaOrRootCandidates: Array.from(
          new Set([
            ...u.morphCandidates.map((c) => c.root || c.stem),
            ...(upasarga ? [`${upasarga.prefix}+${upasarga.remainder}`] : []),
          ])
        ),
        grammaticalAnalysis: u.morphCandidates.slice(0, 4),
        englishMeaningCandidates: enCandidates,
        teluguMeaningCandidates: teCandidates,
        supportingCoordinates: sampleCoords.get(norm) || [],
        confidence: hasVerified ? 0.9 : hasContextual ? 0.55 : hasGrammar ? 0.45 : 0,
        verificationStatus,
      };
    });

  const outDir = path.join(process.cwd(), "data", "knowledge-base");
  fs.mkdirSync(outDir, { recursive: true });
  const summary = {
    generatedAt: new Date().toISOString(),
    totalUniqueTokens: nodes.length,
    verifiedCount,
    contextualCandidateCount,
    grammaticalOnlyCount,
    unknownCount,
  };
  fs.writeFileSync(
    path.join(outDir, "semantic_evidence_graph.json"),
    JSON.stringify({ summary, nodes }, null, 2),
    "utf-8"
  );
  console.log("SEMANTIC EVIDENCE GRAPH:", JSON.stringify(summary));
}

main();
