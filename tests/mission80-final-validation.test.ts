import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();

describe("Mission 80 — Final Telugu Linguistic Quality Validation", () => {
  it("verifies repetition-loop repairs, Vanara spelling repair, and zero remaining MINOR_GRAMMAR/SEMANTIC/CONTEXT errors", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    const report = JSON.parse(
      fs.readFileSync(
        path.join(ROOT, "reports/semantic-learning/mission80-final-validation-report.json"),
        "utf8"
      )
    );

    expect(report.totalRecords).toBe(23291);
    expect(report.humanVerifiedPreserved).toBe(242);
    expect(report.auditedRecords).toBe(23049);
    expect(report.postMission80Counts.MINOR_GRAMMAR).toBe(0);
    expect(report.postMission80Counts.SEMANTIC_ERROR).toBe(0);
    expect(report.postMission80Counts.CONTEXT_ERROR).toBe(0);
    expect(report.stratifiedSampling.sampleSize).toBe(350);

    expect(authoring.records["2.99.40"].teluguExplanation).not.toContain("సాష్టాంగం సాష్టాంగం");
    expect(authoring.records["5.24.20"].teluguExplanation).not.toContain("చీకటి చీకటి");
    expect(authoring.records["6.20.36"].teluguExplanation).toContain("వానరులతో");
    expect(authoring.records["6.20.36"].teluguExplanation).not.toContain("వనారులతో");
  });

  it("preserves all 242 human-verified records, 23,291 English explanations, 648 Sarga shards, and 7 canonical SHA-256 hashes", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    const backup = JSON.parse(
      fs.readFileSync(path.join(ROOT, "backups/mission80/te_shloka_authoring.pre_m80.json"), "utf8")
    );

    const coords = Object.keys(authoring.records);
    expect(coords.length).toBe(23291);

    let hvCount = 0;
    for (const c of coords) {
      const cur = authoring.records[c];
      const prev = backup.records[c];
      expect(cur.englishExplanation).toBe(prev.englishExplanation);

      const isHv = prev.provenance?.humanVerified === true || prev.authoringStatus === "VERIFIED";
      if (isHv) {
        hvCount++;
        expect(JSON.stringify(cur)).toBe(JSON.stringify(prev));
      } else {
        expect(cur.provenance?.humanVerified).toBe(false);
        expect(cur.authoringStatus).toBe("MACHINE_ASSISTED_REVIEW_REQUIRED");
      }
    }
    expect(hvCount).toBe(242);

    const shardDir = path.join(ROOT, "data/translations/te_shloka_sarga_index");
    const shards = fs.readdirSync(shardDir).filter((f) => f.endsWith(".json"));
    expect(shards.length).toBe(648);
    let shardEntries = 0;
    for (const sf of shards) {
      const arr = JSON.parse(fs.readFileSync(path.join(shardDir, sf), "utf8"));
      for (const item of arr) {
        shardEntries++;
        expect(item.teluguExplanation).toBe(authoring.records[item.coordinate].teluguExplanation);
      }
    }
    expect(shardEntries).toBe(23291);

    const expectedHashes: Record<string, string> = {
      "1_balakanda.json": "802991887DC781979AF03FAE3ED7530AB71BD06EEEB5D29BD7E3E6D6778CA4CE",
      "2_ayodhyakanda.json": "E018A3611CD7C3778A02B039C50A38C8AA6B76130A18183B8545B68BB41B2672",
      "3_aranyakanda.json": "0D23F209CF9E6FDB26C3FBA283DBCDDA7EA13827C093EB1511F6CF502504A69B",
      "4_kishkindhakanda.json": "4B7C1793ED1D2DC279D1EEAF9381B298629B1DFDD4F1187A1AAAA7BE7C3E24E3",
      "5_sundarakanda.json": "DA0D824A5E644075DA9EA68A4BF298EAAD4E232A3775DE65FCB69C687017A358",
      "6_yudhhakanda.json": "6BB98DC7B6B91A32A9DC155692182FE488A0A797FD34ECFD3289549E58232134",
      "7_uttarakanda.json": "47950CF1235507E578AD40291C59DD837CE70C2D58E51F64BAF36875F9F02263",
    };
    for (const [kf, hash] of Object.entries(expectedHashes)) {
      const actual = crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(ROOT, "data/ValmikiRamayana", kf)))
        .digest("hex")
        .toUpperCase();
      expect(actual).toBe(hash);
    }
  });
});
