import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSargaDetail } from "@/lib/corpus/kanda-explorer";
import { normalizeSanskritForCorrespondence } from "@/lib/corpus/verified-telugu-lookup";

describe("Mission 26 — Telugu Shloka Authoring Pack (Pilot: 1.1.8)", () => {
  it("loads 1.1.8 from te_shloka_authoring.json with Sanskrit correspondence and MACHINE_ASSISTED_REVIEW_REQUIRED status", () => {
    const authoringPath = path.join(process.cwd(), "data", "translations", "te_shloka_authoring.json");
    const raw = JSON.parse(fs.readFileSync(authoringPath, "utf8"));
    expect(raw.totalRecords).toBeGreaterThanOrEqual(1);
    const pilot = raw.records["1.1.8"];
    expect(pilot).toBeDefined();
    expect(pilot.authoringStatus).toBe("MACHINE_ASSISTED_REVIEW_REQUIRED");
    expect(pilot.provenance.humanVerified).toBe(false);

    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();
    const shloka8 = detail!.shlokas.find((s) => s.shlokaNumber === 8);
    expect(shloka8).toBeDefined();

    // Sanskrit correspondence
    expect(normalizeSanskritForCorrespondence(shloka8!.originalSanskrit)).toBe(
      normalizeSanskritForCorrespondence(pilot.uploadedSanskrit)
    );

    // Original English preserved unchanged
    expect(shloka8!.sourceTranslation).toBe(pilot.englishTranslation);
    expect(shloka8!.sourceExplanation).toBe(pilot.englishExplanation);

    // Telugu Translation & Explanation populated from pilot authoring pack
    expect(shloka8!.teluguAvailable).toBe(true);
    expect(shloka8!.teluguTranslation).toBe(pilot.teluguTranslation);
    expect(shloka8!.teluguExplanation).toBe(pilot.teluguExplanation);
    expect(shloka8!.teluguAuthoringStatus).toBe("MACHINE_ASSISTED_REVIEW_REQUIRED");
    expect(shloka8!.teluguTranslation).not.toBe(shloka8!.sourceTranslation);
    expect(shloka8!.teluguExplanation).not.toBe(shloka8!.sourceExplanation);
  });

  it("keeps missing records unavailable with no English fallback", () => {
    const detail = getSargaDetail(1, 1);
    expect(detail).not.toBeNull();
    const shloka27 = detail!.shlokas.find((s) => s.shlokaNumber === 27);
    expect(shloka27).toBeDefined();
    expect(shloka27!.teluguAvailable).toBe(false);
    expect(shloka27!.teluguTranslation).toBe("తెలుగు అర్థం అందుబాటులో లేదు");
    expect(shloka27!.teluguExplanation).not.toBe(shloka27!.sourceExplanation);
  });

  it("preserves Dharma Samadhana te_authoring.json untouched", () => {
    const teAuthPath = path.join(process.cwd(), "data", "translations", "te_authoring.json");
    const teAuth = JSON.parse(fs.readFileSync(teAuthPath, "utf8"));
    expect(teAuth.totalIncidents).toBe(102);
    expect(Object.keys(teAuth.incidents)).toHaveLength(102);
  });
});
