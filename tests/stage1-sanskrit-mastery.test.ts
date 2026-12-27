import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  extractSanskritLearningRecord,
  getSargaGroupedSplit,
} from "../lib/offline-telugu-semantic-engine/stage1-sanskrit-mastery";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage1-sanskrit-mastery");

describe("Stage 1 — Valmiki Ramayana Sanskrit Mastery Training", () => {
  it("keeps all shlokas of the same Sarga in the same deterministic split", () => {
    const s1 = getSargaGroupedSplit(1, 5);
    const s2 = getSargaGroupedSplit(1, 5);
    expect(s1).toBe(s2);
  });

  it("extracts pure Sanskrit learning records without generating translations", () => {
    const rec = extractSanskritLearningRecord({
      kaanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      sourceSanskrit:
        "तपस्स्वाध्याय निरतं तपस्वी वाग्विदां वरम् ।नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुंगवम् ॥१-१-१॥",
      split: "train",
    });
    expect(rec.tokens.length).toBeGreaterThan(5);
    expect(rec.sentenceStructure.mainVerbToken).toBe("परिपप्रच्छ");
    expect(rec.sentenceStructure.anvayaOrder.length).toBeGreaterThan(3);
  });

  it("verifies Stage 1 leak-free splits, model artifact, and 7-Kanda audit exist", () => {
    expect(
      fs.existsSync(path.join(ROOT, "data", "sanskrit-model-stage1", "stage1_sanskrit_mastery_model.json"))
    ).toBe(true);
    const leak = JSON.parse(fs.readFileSync(path.join(DIR, "stage1_leakage_and_splits.json"), "utf-8"));
    expect(leak.totalCanonicalShlokas).toBe(22681);
    expect(leak.zeroCoordinateOverlap).toBe(true);
    expect(leak.zeroTextOverlapEnforced).toBe(true);

    const kanda = JSON.parse(fs.readFileSync(path.join(DIR, "stage1_7kanda_audit.json"), "utf-8"));
    expect(kanda.kandaAudit.length).toBe(7);
  });
});
