import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 6: 10 Unseen Real Shlokas Blind Generalization Suite", () => {
  const benchmark = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "reports", "semantic-learning", "mission6_benchmark_10.json"), "utf-8")
  ) as {
    shlokas: Array<{ coordinate: string; sourceSanskrit: string }>;
  };

  it("evaluates all 10 unseen shlokas without crashing, keeps humanVerified=false, and refuses false COMPLETE_SUPPORTED", () => {
    expect(benchmark.shlokas).toHaveLength(10);

    for (const item of benchmark.shlokas) {
      const [k, s, sh] = item.coordinate.split(".").map(Number);
      const res = reconstructCompositionalShlokaMeaning({
        kaanda: k,
        sarga: s,
        shloka: sh,
        coordinate: item.coordinate,
        sourceSanskrit: item.sourceSanskrit,
      });

      expect(res.humanVerified).toBe(false);
      expect(res.anvayaCompleteness.complete).toBe(true);
      if (res.unresolvedWords.length > 0) {
        expect(res.englishStatus).not.toBe("COMPLETE_SUPPORTED");
        expect(res.teluguStatus).not.toBe("COMPLETE_SUPPORTED");
        expect(res.propositionEvidence.mainProposition.resolved).toBe(false);
      }
    }
  });
});
