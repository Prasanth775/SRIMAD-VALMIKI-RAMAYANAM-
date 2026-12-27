import fs from "node:fs";
import path from "node:path";
import { getShlokaTranslation } from "../lib/translation/shlokaTranslator";
import { getParallelMeaningByCoordinate } from "../lib/translation/local-smt-aligner";
import { computeSanskritSourceHash, type HybridTargetLanguage, type HybridTranslationRecord } from "../lib/translation/shloka-cache";
import { translateSanskritOfflineNlp } from "../lib/translation/local-sanskrit-nlp";
import { evaluateTranslationQuality } from "../lib/translation/translation-quality";

const KANDA_SPECS = [
  { kandaNumber: 1, name: "Bala Kanda", slug: "bala-kanda", file: "1_balakanda.json" },
  { kandaNumber: 2, name: "Ayodhya Kanda", slug: "ayodhya-kanda", file: "2_ayodhyakanda.json" },
  { kandaNumber: 3, name: "Aranya Kanda", slug: "aranya-kanda", file: "3_aranyakanda.json" },
  { kandaNumber: 4, name: "Kishkindha Kanda", slug: "kishkindha-kanda", file: "4_kishkindhakanda.json" },
  { kandaNumber: 5, name: "Sundara Kanda", slug: "sundara-kanda", file: "5_sundarakanda.json" },
  { kandaNumber: 6, name: "Yuddha Kanda", slug: "yuddha-kanda", file: "6_yudhhakanda.json" },
  { kandaNumber: 7, name: "Uttara Kanda", slug: "uttara-kanda", file: "7_uttarakanda.json" },
] as const;

const GENERATED_ROOT = path.join(process.cwd(), "data", "shloka-translations", "generated");
const BATCH_FLUSH_SIZE = 250;

interface GeneratedPackFile {
  schemaVersion: number;
  kandaNumber: number;
  kandaName: string;
  targetLanguage: HybridTargetLanguage;
  records: Record<string, HybridTranslationRecord>;
}

function loadPack(filePath: string, kandaNumber: number, kandaName: string, lang: HybridTargetLanguage): GeneratedPackFile {
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as GeneratedPackFile;
      if (parsed && typeof parsed.records === "object") return parsed;
    } catch {
      // start fresh if corrupt
    }
  }
  return {
    schemaVersion: 1,
    kandaNumber,
    kandaName,
    targetLanguage: lang,
    records: {},
  };
}

function translateOne(
  kandaNumber: number,
  kandaName: string,
  sarga: number,
  shloka: number,
  originalSanskrit: string,
  sourceHash: string,
  targetLang: HybridTargetLanguage
): HybridTranslationRecord {
  const coordinate = `${kandaNumber}.${sarga}.${shloka}`;
  const now = new Date().toISOString();

  const existing = getShlokaTranslation(kandaNumber, sarga, shloka, targetLang);
  if (existing && existing.status === "approved" && existing.available && existing.translation) {
    return {
      kanda: kandaName,
      kandaNumber,
      sarga,
      shloka,
      coordinate,
      originalSanskrit,
      sourceHash,
      targetLanguage: targetLang,
      translationText: existing.translation,
      isCompleteTranslation: true,
      provider: "local_verified_corpus",
      providerVersion: "approved-corpus-v1",
      status: "approved",
      generatedAt: now,
      reviewInfo: {
        requiresHumanReview: false,
        note: existing.source || "Verified local corpus translation.",
      },
    };
  }

  if (existing && existing.explanatoryAvailable && existing.explanatoryMeaning) {
    return {
      kanda: kandaName,
      kandaNumber,
      sarga,
      shloka,
      coordinate,
      originalSanskrit,
      sourceHash,
      targetLanguage: targetLang,
      translationText:
        targetLang === "te"
          ? "ఈ శ్లోకానికి పూర్తి ప్రత్యక్ష అనువాదం ఇంకా అందుబాటులో లేదు. క్రింద వివరణాత్మక అర్థం (పూర్తి అనువాదం కాదు) ఇవ్వబడింది."
          : "Complete direct verse translation is not yet available for this shloka. An explanatory note (not a complete translation) is shown below.",
      explanatoryText: existing.explanatoryMeaning,
      isCompleteTranslation: false,
      provider: "local_verified_explanatory",
      providerVersion: "explanatory-corpus-v1",
      status: "pending_review",
      generatedAt: now,
      reviewInfo: {
        requiresHumanReview: true,
        note: "Explanatory verse meaning from verified local corpus; pending direct verse-level review.",
      },
    };
  }

  const parallel = getParallelMeaningByCoordinate(coordinate);
  const parallelText = targetLang === "te" ? parallel?.telugu : parallel?.english;
  if (parallelText && parallelText.trim().length > 0) {
    return {
      kanda: kandaName,
      kandaNumber,
      sarga,
      shloka,
      coordinate,
      originalSanskrit,
      sourceHash,
      targetLanguage: targetLang,
      translationText:
        targetLang === "te"
          ? "ఈ శ్లోకానికి పూర్తి ప్రత్యక్ష అనువాదం ఇంకా అందుబాటులో లేదు. క్రింద సంబంధిత వివరణాత్మక అర్థం (పూర్తి అనువాదం కాదు) ఇవ్వబడింది."
          : "Complete direct verse translation is not yet available for this shloka. A related explanatory note (not a complete translation) is shown below.",
      explanatoryText: parallelText.trim(),
      isCompleteTranslation: false,
      provider: "local_incident_parallel",
      providerVersion: "incident-parallel-v1",
      status: "pending_review",
      generatedAt: now,
      reviewInfo: {
        requiresHumanReview: true,
        note: "Matched from verified single-coordinate incident shlokaMeaning; pending direct verse-level review.",
      },
    };
  }

  const nlp = translateSanskritOfflineNlp(originalSanskrit, targetLang);
  const translationText =
    nlp.status === "unavailable"
      ? targetLang === "te"
        ? "స్థానిక సంస్కృత నిఘంటువులో ఈ శ్లోక పదాలకు అనువాదం అందుబాటులో లేదు."
        : "Local Sanskrit lexicon coverage is insufficient to translate this shloka."
      : nlp.translationText;

  // Enforce quality gate
  const q = evaluateTranslationQuality({
    translatedText: translationText,
    targetLanguage: targetLang,
    status: nlp.status === "generated" ? "GENERATED" : nlp.status === "partial" ? "PARTIAL" : "UNAVAILABLE",
    unresolvedTerms: nlp.unresolvedWords,
  });

  const finalStatus =
    nlp.status === "generated" && q.isComplete ? "generated" : nlp.status === "unavailable" ? "unavailable" : "partial";

  return {
    kanda: kandaName,
    kandaNumber,
    sarga,
    shloka,
    coordinate,
    originalSanskrit,
    sourceHash,
    targetLanguage: targetLang,
    translationText,
    isCompleteTranslation: finalStatus === "generated",
    provider: nlp.provider,
    providerVersion: nlp.providerVersion,
    status: finalStatus,
    generatedAt: now,
    reviewInfo: {
      requiresHumanReview: true,
      note:
        finalStatus === "unavailable"
          ? `Local NLP resolved 0/${nlp.unresolvedWords.length} Sanskrit tokens.`
          : finalStatus === "generated"
            ? `Complete sentence generated locally (${nlp.coveragePercent}% coverage); not yet human-reviewed.`
            : `Partial word-level gloss only (${nlp.coveragePercent}% coverage; ${nlp.unresolvedWords.length} unresolved words). Not a complete sentence translation.`,
    },
    nlpDetails: {
      coveragePercent: nlp.coveragePercent,
      resolvedWords: nlp.resolvedWords,
      unresolvedWords: nlp.unresolvedWords,
    },
  };
}

function main() {
  const start = Date.now();
  fs.mkdirSync(path.join(GENERATED_ROOT, "en"), { recursive: true });
  fs.mkdirSync(path.join(GENERATED_ROOT, "te"), { recursive: true });

  const manifest: Record<string, any> = {
    startedAt: new Date(start).toISOString(),
    totalUniqueCoordinates: 0,
    languages: {
      en: { approved: 0, generated: 0, pending_review: 0, partial: 0, unavailable: 0, failed: 0 },
      te: { approved: 0, generated: 0, pending_review: 0, partial: 0, unavailable: 0, failed: 0 },
    },
    perKanda: {} as Record<string, any>,
    failedCoordinates: [] as Array<{ coordinate: string; lang: string; error: string }>,
  };

  for (const spec of KANDA_SPECS) {
    const rawRows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", spec.file), "utf-8")
    ) as Array<{ kaanda: number; sarg: number; shloka: number; text: string }>;

    const uniqueRows: Array<{ sarg: number; shloka: number; text: string; coord: string; hash: string }> = [];
    const seen = new Set<string>();
    for (const r of rawRows) {
      const coord = `${r.kaanda}.${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      uniqueRows.push({
        sarg: r.sarg,
        shloka: r.shloka,
        text: r.text,
        coord,
        hash: computeSanskritSourceHash(r.text),
      });
    }

    manifest.totalUniqueCoordinates += uniqueRows.length;
    manifest.perKanda[spec.kandaNumber] = {
      kandaName: spec.name,
      uniqueCoordinates: uniqueRows.length,
      en: { approved: 0, generated: 0, pending_review: 0, partial: 0, unavailable: 0 },
      te: { approved: 0, generated: 0, pending_review: 0, partial: 0, unavailable: 0 },
    };

    for (const lang of ["en", "te"] as const) {
      const outFile = path.join(GENERATED_ROOT, lang, `${spec.kandaNumber}_${spec.slug}.json`);
      const pack = loadPack(outFile, spec.kandaNumber, spec.name, lang);
      let dirty = 0;

      for (let i = 0; i < uniqueRows.length; i++) {
        const row = uniqueRows[i];
        const existing = pack.records[row.coord];
        let rec: HybridTranslationRecord;

        if (existing && existing.sourceHash === row.hash) {
          rec = existing;
        } else {
          try {
            rec = translateOne(spec.kandaNumber, spec.name, row.sarg, row.shloka, row.text, row.hash, lang);
            pack.records[row.coord] = rec;
            dirty++;
          } catch (err: any) {
            manifest.languages[lang].failed++;
            manifest.failedCoordinates.push({
              coordinate: row.coord,
              lang,
              error: String(err?.message || err),
            });
            continue;
          }
        }

        manifest.languages[lang][rec.status]++;
        manifest.perKanda[spec.kandaNumber][lang][rec.status]++;

        if (dirty >= BATCH_FLUSH_SIZE) {
          fs.writeFileSync(outFile, JSON.stringify(pack), "utf-8");
          dirty = 0;
        }
      }

      if (dirty > 0 || !fs.existsSync(outFile)) {
        fs.writeFileSync(outFile, JSON.stringify(pack), "utf-8");
      }
    }
    console.log(`Kanda ${spec.kandaNumber} (${spec.name}): ${uniqueRows.length} unique coords processed`);
  }

  manifest.completedAt = new Date().toISOString();
  manifest.elapsedMs = Date.now() - start;
  fs.writeFileSync(path.join(GENERATED_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2), "utf-8");
  console.log("=== BATCH COMPLETE ===");
  console.log(JSON.stringify(manifest, null, 2));
}

main();
