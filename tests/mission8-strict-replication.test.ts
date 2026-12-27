import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { reconstructCompositionalShlokaMeaning } from "../lib/offline-telugu-semantic-engine/compositional-meaning-engine";

describe("Mission 8: Strict Mission 5 Replication on 10 Real Shlokas", () => {
  const benchmark = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "reports", "semantic-learning", "mission8_independent_benchmark.json"), "utf-8")
  ) as { shlokas: Array<{ coordinate: string; sourceSanskrit: string }> };

  it("5.20.1: recognizes सीताया (-आया) as v6 genitive, not v1 subject, and assigns राक्षसाधिपः as subject", () => {
    const s5201 = benchmark.shlokas.find((s) => s.coordinate === "5.20.1")!;
    const res = reconstructCompositionalShlokaMeaning({
      kaanda: 5,
      sarga: 20,
      shloka: 1,
      coordinate: "5.20.1",
      sourceSanskrit: s5201.sourceSanskrit,
    });
    expect(res.proposition.subject.sanskrit).toBe("राक्षसाधिपः");
    expect(res.proposition.predicate.sanskrit).toBe("प्रत्युवाच");
    expect(res.proposition.object.sanskrit).toBe("सीतां");
  });

  it("keeps humanVerified=false and never forces COMPLETE_SUPPORTED across the 10 Mission 8 shlokas", () => {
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
      expect(res.teluguMeaning).not.toContain("యొక్కను");
      if (res.unresolvedWords.length > 0) {
        expect(res.englishStatus).toBe("PARTIAL_SUPPORTED");
        expect(res.teluguStatus).toBe("PARTIAL_SUPPORTED");
      }
    }
  });
});
