import fs from "node:fs";
import path from "node:path";
import { tokenizeSanskritShloka } from "../lib/translation/local-sanskrit-nlp";
import { analyzeTokenCandidates } from "../lib/sanskrit-engine/morphology-candidates";

const KANDA_FILES = [
  "1_balakanda.json",
  "2_ayodhyakanda.json",
  "3_aranyakanda.json",
  "4_kishkindhakanda.json",
  "5_sundarakanda.json",
  "6_yudhhakanda.json",
  "7_uttarakanda.json",
];

function main() {
  const freq = new Map<string, number>();
  const rawSurface = new Map<string, string>();

  for (const file of KANDA_FILES) {
    const rows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", file), "utf-8")
    ) as Array<{ kaanda: number | string; sarg: number; shloka: number; text: string }>;
    const seen = new Set<string>();
    for (const r of rows) {
      const coord = `${file}:${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      for (const tok of tokenizeSanskritShloka(r.text || "")) {
        const norm = tok.normalize("NFC");
        freq.set(norm, (freq.get(norm) || 0) + 1);
        if (!rawSurface.has(norm)) rawSurface.set(norm, tok);
      }
    }
  }

  let verifiedMeaningCount = 0;
  let grammaticalCandidateOnlyCount = 0;
  let unknownCount = 0;

  const entries = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([norm, count]) => {
      const u = analyzeTokenCandidates(norm);
      const top = u.morphCandidates[0];
      const verificationStatus = u.knownInLexicon
        ? "VERIFIED_MEANING"
        : u.morphCandidates.length > 0 || u.sandhiCandidates.length > 0
          ? "GRAMMATICAL_CANDIDATE_ONLY"
          : "UNKNOWN";

      if (verificationStatus === "VERIFIED_MEANING") verifiedMeaningCount++;
      else if (verificationStatus === "GRAMMATICAL_CANDIDATE_ONLY") grammaticalCandidateOnlyCount++;
      else unknownCount++;

      return {
        originalForm: rawSurface.get(norm) || norm,
        normalizedForm: norm,
        frequency: count,
        possibleStems: Array.from(new Set(u.morphCandidates.map((c) => c.stem))),
        possibleRoots: Array.from(new Set(u.morphCandidates.map((c) => c.root).filter(Boolean))),
        grammaticalCategory: top?.pos || "unknown",
        gender: top?.gender || "unspecified",
        number: top?.number || "unspecified",
        caseOrVibhakti: top?.vibhakti || null,
        verbForm: top?.pos === "verb" ? top.rule : null,
        lakara: top?.lakara || null,
        meaning: u.englishMeaning || u.teluguMeaning ? { en: u.englishMeaning, te: u.teluguMeaning } : null,
        evidenceAndProvenance: u.meaningSource || (top ? top.rule : "corpus_surface_only"),
        confidence: top?.confidence ?? 0,
        verificationStatus,
      };
    });

  const outDir = path.join(process.cwd(), "data", "knowledge-base");
  fs.mkdirSync(outDir, { recursive: true });
  const summary = {
    generatedAt: new Date().toISOString(),
    uniqueTokens: entries.length,
    verifiedMeaningCount,
    grammaticalCandidateOnlyCount,
    unknownCount,
  };
  fs.writeFileSync(
    path.join(outDir, "corpus_derived_lexicon.json"),
    JSON.stringify({ summary, entries }, null, 2),
    "utf-8"
  );
  console.log("CORPUS DERIVED LEXICON:", JSON.stringify(summary));
}

main();
