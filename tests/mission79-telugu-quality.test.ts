import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();

describe("Mission 79 — Complete Telugu Translation Quality Audit & Safe Repair", () => {
  it("repairs all 4 mandatory regression examples and semantic/context patterns safely", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    const r118 = authoring.records["1.1.8"];
    expect(r118.teluguExplanation).toContain("తేజస్సు");
    expect(r118.teluguExplanation).not.toContain("ఆత్మగౌరవం");
    expect(r118.teluguExplanation).toContain("ఆత్మనిగ్రహం");
    expect(r118.teluguExplanation).not.toContain("స్వీయ ఆదేశం");
    expect(r118.teluguExplanation).toContain("ఇక్ష్వాకు మహారాజు వంశంలో");
    expect(r118.teluguExplanation).not.toContain("ఇశ్వాకు రాజు జాతిలో");
    expect(r118.provenance.humanVerified).toBe(false);
    expect(r118.authoringStatus).toBe("MACHINE_ASSISTED_REVIEW_REQUIRED");

    const r1125 = authoring.records["1.1.25"];
    expect(r1125.teluguExplanation).toContain("అనురాగం కలిగి ఉంటాడు");
    expect(r1125.teluguExplanation).not.toContain("ఆకర్షించబడతాడు");

    const r7704 = authoring.records["7.70.4"];
    expect(r7704.teluguExplanation).toContain("చేతులు జోడించి");
    expect(r7704.teluguExplanation).not.toContain("చేతులు ముడుచుకొని");

    const r719 = authoring.records["7.1.9"];
    expect(r719.teluguExplanation).toContain("మహాత్ముడైన");
    expect(r719.teluguExplanation).not.toContain("గొప్ప ఆత్మగల");
  });

  it("preserves all 242 human-verified records, 23,291 English explanations, 648 Sarga shards, and 7 canonical SHA-256 hashes", () => {
    const authoring = JSON.parse(
      fs.readFileSync(path.join(ROOT, "data/translations/te_shloka_authoring.json"), "utf8")
    );
    const backup = JSON.parse(
      fs.readFileSync(path.join(ROOT, "backups/mission79/te_shloka_authoring.pre_m79.json"), "utf8")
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

    // Check 648 shards sync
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

    // Check reports & 50+ before-and-after examples
    const qualityReport = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission79-quality-report.json"), "utf8")
    );
    const repairReport = JSON.parse(
      fs.readFileSync(path.join(ROOT, "reports/semantic-learning/mission79-repair-report.json"), "utf8")
    );
    expect(qualityReport.auditedRecords).toBe(23049);
    expect(repairReport.repairSummary.examples.length).toBeGreaterThanOrEqual(50);

    // Check 7 canonical SHA-256 hashes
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
