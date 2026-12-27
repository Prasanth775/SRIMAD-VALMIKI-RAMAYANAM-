import fs from "node:fs";
import path from "node:path";
import teAuthoringData from "../data/translations/te_authoring.json";
import { getShlokaTranslation } from "../lib/translation/shlokaTranslator";
import type { KandaTatparyaPack, ShlokaTatparyaRecord, TatparyaLanguage } from "../lib/tatparya/tatparya-store";

const KANDA_SPECS = [
  { kandaNumber: 1, name: "Bala Kanda", slug: "bala-kanda", file: "1_balakanda.json" },
  { kandaNumber: 2, name: "Ayodhya Kanda", slug: "ayodhya-kanda", file: "2_ayodhyakanda.json" },
  { kandaNumber: 3, name: "Aranya Kanda", slug: "aranya-kanda", file: "3_aranyakanda.json" },
  { kandaNumber: 4, name: "Kishkindha Kanda", slug: "kishkindha-kanda", file: "4_kishkindhakanda.json" },
  { kandaNumber: 5, name: "Sundara Kanda", slug: "sundara-kanda", file: "5_sundarakanda.json" },
  { kandaNumber: 6, name: "Yuddha Kanda", slug: "yuddha-kanda", file: "6_yudhhakanda.json" },
  { kandaNumber: 7, name: "Uttara Kanda", slug: "uttara-kanda", file: "7_uttarakanda.json" },
] as const;

const OUT_ROOT = path.join(process.cwd(), "data", "shloka-tatparya");

function buildIncidentSingleCoordMap(): Map<string, { en: string; te: string; id: string }> {
  const map = new Map<string, { en: string; te: string; id: string }>();
  const incidents = ((teAuthoringData as Record<string, any>)?.incidents || {}) as Record<string, any>;
  for (const [id, inc] of Object.entries(incidents)) {
    const refs = Array.isArray(inc?.exactShlokaReferences) ? inc.exactShlokaReferences : [];
    if (refs.length !== 1) continue;
    const coord = String(refs[0]).trim();
    const en = (inc?.shlokaMeaning?.en || "").trim();
    const te = (inc?.shlokaMeaning?.te || "").trim();
    if (!map.has(coord) && (en || te)) {
      map.set(coord, { en, te, id });
    }
  }
  return map;
}

function main() {
  fs.mkdirSync(path.join(OUT_ROOT, "en"), { recursive: true });
  fs.mkdirSync(path.join(OUT_ROOT, "te"), { recursive: true });

  const incidentMap = buildIncidentSingleCoordMap();
  const manifest: Record<string, any> = {
    generatedAt: new Date().toISOString(),
    totalUniqueCoordinates: 0,
    en: { VERIFIED: 0, NEEDS_REVIEW: 0, PENDING: 0 },
    te: { VERIFIED: 0, NEEDS_REVIEW: 0, PENDING: 0 },
    perKanda: {} as Record<string, any>,
  };

  for (const spec of KANDA_SPECS) {
    const rows = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "ValmikiRamayana", spec.file), "utf-8")
    ) as Array<{ kaanda: number; sarg: number; shloka: number; text: string }>;

    const uniqueCoords: Array<{ sarg: number; shloka: number; coord: string }> = [];
    const seen = new Set<string>();
    for (const r of rows) {
      const coord = `${spec.kandaNumber}.${r.sarg}.${r.shloka}`;
      if (seen.has(coord)) continue;
      seen.add(coord);
      uniqueCoords.push({ sarg: r.sarg, shloka: r.shloka, coord });
    }

    manifest.totalUniqueCoordinates += uniqueCoords.length;
    manifest.perKanda[spec.kandaNumber] = {
      kandaName: spec.name,
      uniqueCoordinates: uniqueCoords.length,
      en: { VERIFIED: 0, NEEDS_REVIEW: 0, PENDING: 0 },
      te: { VERIFIED: 0, NEEDS_REVIEW: 0, PENDING: 0 },
    };

    for (const lang of ["en", "te"] as TatparyaLanguage[]) {
      const records: Record<string, ShlokaTatparyaRecord> = {};
      let verifiedCount = 0;
      let needsReviewCount = 0;
      let pendingCount = 0;

      for (const item of uniqueCoords) {
        const lookup = getShlokaTranslation(spec.kandaNumber, item.sarg, item.shloka, lang);
        let text = "";
        let source = "pending_verification";
        let status: "VERIFIED" | "NEEDS_REVIEW" | "PENDING" = "PENDING";

        if (lookup.available && lookup.translation) {
          text = lookup.translation.trim();
          source = `verified_shloka_pack:${lookup.status}`;
          status = "VERIFIED";
        } else if (lookup.explanatoryAvailable && lookup.explanatoryMeaning) {
          text = lookup.explanatoryMeaning.trim();
          source = `verified_shloka_pack:${lookup.status}`;
          status = "NEEDS_REVIEW";
        } else {
          const inc = incidentMap.get(item.coord);
          const incText = lang === "te" ? inc?.te : inc?.en;
          if (incText) {
            text = incText.trim();
            source = `verified_incident:${inc!.id}`;
            status = "NEEDS_REVIEW";
          }
        }

        if (status === "VERIFIED") verifiedCount++;
        else if (status === "NEEDS_REVIEW") needsReviewCount++;
        else pendingCount++;

        records[item.coord] = {
          kanda: spec.kandaNumber,
          sarga: item.sarg,
          shloka: item.shloka,
          coordinate: item.coord,
          language: lang,
          status,
          tatparya: text,
          source,
        };
      }

      manifest[lang].VERIFIED += verifiedCount;
      manifest[lang].NEEDS_REVIEW += needsReviewCount;
      manifest[lang].PENDING += pendingCount;
      manifest.perKanda[spec.kandaNumber][lang] = {
        VERIFIED: verifiedCount,
        NEEDS_REVIEW: needsReviewCount,
        PENDING: pendingCount,
      };

      const pack: KandaTatparyaPack = {
        schemaVersion: 1,
        kandaNumber: spec.kandaNumber,
        kandaName: spec.name,
        language: lang,
        totalUniqueCoordinates: uniqueCoords.length,
        verifiedCount,
        needsReviewCount,
        pendingCount,
        records,
      };
      fs.writeFileSync(
        path.join(OUT_ROOT, lang, `${spec.kandaNumber}_${spec.slug}.json`),
        JSON.stringify(pack),
        "utf-8"
      );
    }
  }

  fs.writeFileSync(path.join(OUT_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2), "utf-8");
  console.log(JSON.stringify(manifest, null, 2));
}

main();
