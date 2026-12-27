import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildStage3SentenceRepresentation } from "../lib/offline-telugu-semantic-engine/stage3-sentence-engine";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "reports", "stage3-complete-sanskrit-sentence-understanding");

describe("Stage 3 — Complete Sanskrit Sentence Understanding Engine", () => {
  it("excludes vocatives from subject and tracks Karaka roles and Anvaya", () => {
    const rep = buildStage3SentenceRepresentation({
      coordinate: "1.1.5",
      sourceSanskrit: "एतत् इच्छामि अहम् श्रोतुम् परम् कौतूहलम् हि मे ।महर्षे त्वम् समर्थोऽसि ज्ञातुम् एवम् विधम् नरम् ॥१-१-५॥",
    });
    expect(rep.mainClause.subject.token).not.toBe("महर्षे");
    expect(rep.anvaya.primary.length).toBeGreaterThan(3);
  });

  it("separates quoted iti and participial clauses from main narrative verb on 1.1.6", () => {
    const rep = buildStage3SentenceRepresentation({
      coordinate: "1.1.6",
      sourceSanskrit:
        "श्रुत्वा च एतत् त्रिलोकज्ञो वाल्मीकेः नारदो वचः ।श्रूयताम् इति च आमंत्र्य प्रहृष्टो वाक्यम् अब्रवीत् ॥१-१-६॥",
    });
    expect(rep.mainClause.mainVerb.token).toBe("अब्रवीत्");
    expect(rep.secondaryClauses.some((c) => c.clauseType === "quoted_iti")).toBe(true);
    expect(rep.secondaryClauses.some((c) => c.clauseType === "participial")).toBe(true);
  });

  it("verifies Stage 3 reports and 35-shloka 7-Kanda inspectable audit exist", () => {
    expect(fs.existsSync(path.join(DIR, "STAGE3_FINAL_REPORT.md"))).toBe(true);
    const m = JSON.parse(fs.readFileSync(path.join(DIR, "stage3_metrics_and_ablation.json"), "utf-8"));
    expect(m.testShlokas).toBe(2750);
    expect(m.stage3Results.subjectVerbAgreementPercent).toBeGreaterThan(95);

    const ex = JSON.parse(fs.readFileSync(path.join(DIR, "stage3_35_inspectable_examples.json"), "utf-8"));
    expect(ex.count).toBe(35);
  });
});
