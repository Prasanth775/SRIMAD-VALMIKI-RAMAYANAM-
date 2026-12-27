import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

describe("UI Cleanup — Remove Classification and Pending Source Sections", () => {
  it("removes classification badges, partial coverage notes, pending match badges, and Padartham & Anvayam UI from ShlokaDetailClient", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "components", "ShlokaDetailClient.tsx"),
      "utf8"
    );

    // 1. No classification display or explanatory messages
    expect(src).not.toContain("STRONG_PARTIAL");
    expect(src).not.toContain("PARTIAL");
    expect(src).not.toContain("Partial Telugu coverage");
    expect(src).not.toContain("some lexical details remain unresolved");
    expect(src).not.toContain("teluguMeaningMatchType");
    expect(src).not.toContain("teluguPartialCoverageNote");
    expect(src).not.toContain('data-testid="shloka-explanation-match-type-badge"');
    expect(src).not.toContain('data-testid="shloka-explanation-partial-note"');

    // 2. No Uploaded Source (Pending Match) badge or Padartham & Anvayam section
    expect(src).not.toContain("Uploaded Source (Pending Match)");
    expect(src).not.toContain("Pending Match");
    expect(src).not.toContain("matchStatusLabel");
    expect(src).not.toContain('data-testid="shloka-match-status-badge"');
    expect(src).not.toContain("పదార్థాలు & అన్వయం చూపు");
    expect(src).not.toContain("పదార్థాలు & అన్వయం దాచు");
    expect(src).not.toContain("Show Word Meanings & Anvaya");
    expect(src).not.toContain("Hide Word Meanings & Anvaya");
    expect(src).not.toContain('data-testid="shloka-word-meanings-anvaya-section"');
    expect(src).not.toContain('data-testid="shloka-word-meanings-anvaya-toggle"');
    expect(src).not.toContain('data-testid="shloka-word-meanings-anvaya-panel"');
    expect(src).not.toContain("showWordMeaningsAnvaya");
    expect(src).not.toContain("sargaCompositionalMap");

    // 3. Preserve Sanskrit Shloka, English Translation, English Meaning/Explanation, and Telugu Explanation + toggle
    expect(src).toContain("SanskritThreeScriptDisplay");
    expect(src).toContain("active.originalSanskrit");
    expect(src).toContain("English Translation");
    expect(src).toContain("active.sourceTranslation");
    expect(src).toContain('data-testid="shloka-source-explanation-section"');
    expect(src).toContain('data-testid="explanation-lang-btn-en"');
    expect(src).toContain('data-testid="explanation-lang-btn-te"');
    expect(src).toContain("active.teluguExplanation");
    expect(src).toContain("active.sourceExplanation");
  });
});
