import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { composeShlokaTeluguMeaning } from "@/lib/corpus/mission37-compositional-telugu";

describe("Mission 37 — Compositional Sanskrit-to-Telugu Meaning Engine", () => {
  it("classifies lexically grounded shloka 1.1.1 cleanly with humanVerified=false", () => {
    const res = composeShlokaTeluguMeaning({
      kaanda: 1,
      sarga: 1,
      shloka: 1,
      coordinate: "1.1.1",
      sourceSanskrit:
        "तपस्स्वाध्यायनिरतं तपस्वी वाग्विदां वरम् । नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुङ्गवम् ॥१-१-१॥",
    });
    expect(res.humanVerified).toBe(false);
    expect(res.teluguMeaning).toBeTruthy();
    expect(["COMPLETE_COMPOSITIONAL", "PARTIAL_COMPOSITIONAL"]).toContain(res.classification);
  });

  it("never promotes incomplete or lexical-only compositions to COMPLETE_COMPOSITIONAL", () => {
    const res = composeShlokaTeluguMeaning({
      kaanda: 1,
      sarga: 1,
      shloka: 27,
      coordinate: "1.1.27",
      sourceSanskrit:
        "जनकस्य कुले जाता देव मायेव निर्मिता । सर्वलक्षणसम्पन्ना नारीणामुत्तमा वधूः ॥१-१-२७॥",
    });
    expect(res.humanVerified).toBe(false);
    expect(res.classification).not.toBe("COMPLETE_COMPOSITIONAL");
  });

  it("records the 300-shloka benchmark honestly in mission37-300-benchmark.json", () => {
    const bp = path.join(
      process.cwd(),
      "reports",
      "semantic-learning",
      "mission37-300-benchmark.json"
    );
    const b = JSON.parse(fs.readFileSync(bp, "utf8"));
    expect(b.summary.sampledTotal).toBe(300);
    expect(b.summary.byClassification.COMPLETE_COMPOSITIONAL).toBe(0);
    expect(b.summary.avgWordCoverageRatio).toBeLessThan(0.6);
  });
});
