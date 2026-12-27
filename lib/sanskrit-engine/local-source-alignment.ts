import fs from "node:fs";
import path from "node:path";
import { CHARACTERS_KNOWLEDGE_BASE } from "../knowledge/factual-knowledge-base";

export type AlignmentStatus =
  | "VERIFIED"
  | "NEEDS_REVIEW"
  | "GENERATED_DRAFT"
  | "INSUFFICIENT_EVIDENCE";

export interface AlignedSourceCandidate {
  coordinate: string;
  language: "en" | "te";
  meaning: string;
  sourceName: string;
  sourceFile: string;
  supportingEvidence: string;
  confidence: number;
  status: AlignmentStatus;
}

export interface LocalSourceInventoryCounts {
  shlokaTatparyaVerifiedEn: number;
  shlokaTatparyaVerifiedTe: number;
  shlokaTatparyaNeedsReviewEn: number;
  shlokaTatparyaNeedsReviewTe: number;
  shlokaTranslationsApprovedEn: number;
  shlokaTranslationsApprovedTe: number;
  shlokaTranslationsExplanatoryEn: number;
  shlokaTranslationsExplanatoryTe: number;
  authoringShlokaMeaningEn: number;
  authoringShlokaMeaningTe: number;
  ramayanaProcessedEn: number;
  characterKbEn: number;
  characterKbTe: number;
}

export function normalizeCoordinate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d+)[.\-:](\d+)[.\-:](\d+)$/);
  if (!m) return null;
  return `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}`;
}

export function loadAllLocalAlignedSources(root: string = process.cwd()): {
  enByCoord: Map<string, AlignedSourceCandidate[]>;
  teByCoord: Map<string, AlignedSourceCandidate[]>;
  inventory: LocalSourceInventoryCounts;
} {
  const enByCoord = new Map<string, AlignedSourceCandidate[]>();
  const teByCoord = new Map<string, AlignedSourceCandidate[]>();

  const pushCandidate = (map: Map<string, AlignedSourceCandidate[]>, cand: AlignedSourceCandidate) => {
    if (!cand.meaning.trim()) return;
    const arr = map.get(cand.coordinate) || [];
    arr.push(cand);
    map.set(cand.coordinate, arr);
  };

  const inventory: LocalSourceInventoryCounts = {
    shlokaTatparyaVerifiedEn: 0,
    shlokaTatparyaVerifiedTe: 0,
    shlokaTatparyaNeedsReviewEn: 0,
    shlokaTatparyaNeedsReviewTe: 0,
    shlokaTranslationsApprovedEn: 0,
    shlokaTranslationsApprovedTe: 0,
    shlokaTranslationsExplanatoryEn: 0,
    shlokaTranslationsExplanatoryTe: 0,
    authoringShlokaMeaningEn: 0,
    authoringShlokaMeaningTe: 0,
    ramayanaProcessedEn: 0,
    characterKbEn: 0,
    characterKbTe: 0,
  };

  // 1. data/shloka-tatparya/{en,te}/*.json
  for (const lang of ["en", "te"] as const) {
    const dir = path.join(root, "data", "shloka-tatparya", lang);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith(".json")) continue;
      const d = JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8"));
      for (const rec of Object.values(d.records || {}) as Array<{
        coordinate: string;
        status: string;
        tatparya: string;
        source: string;
      }>) {
        const coord = normalizeCoordinate(rec.coordinate);
        if (!coord || !rec.tatparya?.trim()) continue;
        if (rec.status === "VERIFIED") {
          if (lang === "en") inventory.shlokaTatparyaVerifiedEn++;
          else inventory.shlokaTatparyaVerifiedTe++;
          pushCandidate(lang === "en" ? enByCoord : teByCoord, {
            coordinate: coord,
            language: lang,
            meaning: rec.tatparya.trim(),
            sourceName: "shloka_tatparya_verified",
            sourceFile: `data/shloka-tatparya/${lang}/${file}`,
            supportingEvidence: rec.source || "verified_tatparya",
            confidence: 1.0,
            status: "VERIFIED",
          });
        } else if (rec.status === "NEEDS_REVIEW") {
          if (lang === "en") inventory.shlokaTatparyaNeedsReviewEn++;
          else inventory.shlokaTatparyaNeedsReviewTe++;
          pushCandidate(lang === "en" ? enByCoord : teByCoord, {
            coordinate: coord,
            language: lang,
            meaning: rec.tatparya.trim(),
            sourceName: "shloka_tatparya_needs_review",
            sourceFile: `data/shloka-tatparya/${lang}/${file}`,
            supportingEvidence: rec.source || "needs_review_tatparya",
            confidence: 0.85,
            status: "NEEDS_REVIEW",
          });
        }
      }
    }
  }

  // 2. data/shloka-translations/{en,te}/*.json (approved + explanatory_only)
  for (const lang of ["en", "te"] as const) {
    const dir = path.join(root, "data", "shloka-translations", lang);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith(".json")) continue;
      const d = JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8"));
      for (const [k, rec] of Object.entries(d.records || {}) as Array<[string, {
        status?: string;
        translation?: string;
        explanatoryMeaning?: string;
        source?: string;
      }]>) {
        const coord = normalizeCoordinate(k);
        if (!coord) continue;
        if (rec.status === "approved" && rec.translation?.trim()) {
          if (lang === "en") inventory.shlokaTranslationsApprovedEn++;
          else inventory.shlokaTranslationsApprovedTe++;
          pushCandidate(lang === "en" ? enByCoord : teByCoord, {
            coordinate: coord,
            language: lang,
            meaning: rec.translation.trim(),
            sourceName: "shloka_translations_approved",
            sourceFile: `data/shloka-translations/${lang}/${file}`,
            supportingEvidence: rec.source || "approved_direct_translation",
            confidence: 1.0,
            status: "VERIFIED",
          });
        } else if (rec.status === "explanatory_only" && rec.explanatoryMeaning?.trim()) {
          if (lang === "en") inventory.shlokaTranslationsExplanatoryEn++;
          else inventory.shlokaTranslationsExplanatoryTe++;
          pushCandidate(lang === "en" ? enByCoord : teByCoord, {
            coordinate: coord,
            language: lang,
            meaning: rec.explanatoryMeaning.trim(),
            sourceName: "shloka_translations_explanatory",
            sourceFile: `data/shloka-translations/${lang}/${file}`,
            supportingEvidence: rec.source || "verified_explanatory_meaning",
            confidence: 0.92,
            status: "VERIFIED",
          });
        }
      }
    }
  }

  // 3. data/translations/te_authoring.json (exactShlokaReferences + shlokaMeaning)
  const teAuthPath = path.join(root, "data", "translations", "te_authoring.json");
  if (fs.existsSync(teAuthPath)) {
    const teAuth = JSON.parse(fs.readFileSync(teAuthPath, "utf-8"));
    for (const [incId, inc] of Object.entries(teAuth.incidents || {}) as Array<[string, {
      exactShlokaReferences?: string[];
      shlokaMeaning?: { en?: string; te?: string; reviewStatus?: string };
    }]>) {
      const refs = inc.exactShlokaReferences || [];
      const sm = inc.shlokaMeaning;
      if (refs.length !== 1 || !sm) continue;
      const coord = normalizeCoordinate(refs[0]);
      if (!coord) continue;
      const isVerified = sm.reviewStatus === "verified" || sm.reviewStatus === "approved";
      const status: AlignmentStatus = isVerified ? "VERIFIED" : "NEEDS_REVIEW";
      const conf = isVerified ? 0.98 : 0.85;

      if (sm.en?.trim()) {
        inventory.authoringShlokaMeaningEn++;
        pushCandidate(enByCoord, {
          coordinate: coord,
          language: "en",
          meaning: sm.en.trim(),
          sourceName: "authoring_shlokaMeaning",
          sourceFile: "data/translations/te_authoring.json",
          supportingEvidence: `incident:${incId} (reviewStatus=${sm.reviewStatus || "unspecified"})`,
          confidence: conf,
          status,
        });
      }
      if (sm.te?.trim()) {
        inventory.authoringShlokaMeaningTe++;
        pushCandidate(teByCoord, {
          coordinate: coord,
          language: "te",
          meaning: sm.te.trim(),
          sourceName: "authoring_shlokaMeaning",
          sourceFile: "data/translations/te_authoring.json",
          supportingEvidence: `incident:${incId} (reviewStatus=${sm.reviewStatus || "unspecified"})`,
          confidence: conf,
          status,
        });
      }
    }
  }

  // 4. data/processed/ramayana_processed.json
  const procPath = path.join(root, "data", "processed", "ramayana_processed.json");
  if (fs.existsSync(procPath)) {
    const proc = JSON.parse(fs.readFileSync(procPath, "utf-8"));
    for (const entry of proc) {
      for (const s of entry.slokas || []) {
        const coord = normalizeCoordinate(s.ref);
        if (coord && s.meaning?.trim()) {
          inventory.ramayanaProcessedEn++;
          pushCandidate(enByCoord, {
            coordinate: coord,
            language: "en",
            meaning: s.meaning.trim(),
            sourceName: "ramayana_processed",
            sourceFile: "data/processed/ramayana_processed.json",
            supportingEvidence: `${entry.id || "HP"}:${s.source || "verified_processed"}`,
            confidence: 0.98,
            status: "VERIFIED",
          });
        }
      }
    }
  }

  // 5. lib/knowledge/factual-knowledge-base.ts (CHARACTERS_KNOWLEDGE_BASE)
  for (const ch of CHARACTERS_KNOWLEDGE_BASE) {
    const coord = normalizeCoordinate(ch.verseRef);
    if (!coord) continue;
    if (ch.englishTranslation?.trim()) {
      inventory.characterKbEn++;
      pushCandidate(enByCoord, {
        coordinate: coord,
        language: "en",
        meaning: ch.englishTranslation.trim(),
        sourceName: "factual_knowledge_base_character",
        sourceFile: "lib/knowledge/factual-knowledge-base.ts",
        supportingEvidence: `character:${ch.id}`,
        confidence: 0.98,
        status: "VERIFIED",
      });
    }
    if (ch.teluguTranslation?.trim()) {
      inventory.characterKbTe++;
      pushCandidate(teByCoord, {
        coordinate: coord,
        language: "te",
        meaning: ch.teluguTranslation.trim(),
        sourceName: "factual_knowledge_base_character",
        sourceFile: "lib/knowledge/factual-knowledge-base.ts",
        supportingEvidence: `character:${ch.id}`,
        confidence: 0.98,
        status: "VERIFIED",
      });
    }
  }

  return { enByCoord, teByCoord, inventory };
}

export function selectBestAlignedCandidate(
  candidates: AlignedSourceCandidate[] | undefined
): AlignedSourceCandidate | null {
  if (!candidates || candidates.length === 0) return null;
  const rank = (s: AlignmentStatus) =>
    s === "VERIFIED" ? 3 : s === "NEEDS_REVIEW" ? 2 : s === "GENERATED_DRAFT" ? 1 : 0;
  return [...candidates].sort((a, b) => rank(b.status) - rank(a.status) || b.confidence - a.confidence)[0];
}
