import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

describe('UI Change — Remove Telugu Translation, Preserve Telugu Explanation', () => {
  it('removes Telugu Translation heading, toggle, and placeholder while preserving Meaning / Explanation Telugu toggle', () => {
    const src = fs.readFileSync(path.join(ROOT, 'components', 'ShlokaDetailClient.tsx'), 'utf8');

    expect(src).not.toContain('తెలుగు అనువాదం (Translation)');
    expect(src).not.toContain('data-testid="translation-lang-btn-en"');
    expect(src).not.toContain('data-testid="translation-lang-btn-te"');
    expect(src).not.toContain('active.teluguTranslation');

    expect(src).toContain('English Translation');
    expect(src).toContain('data-testid="shloka-source-translation-section"');
    expect(src).toContain('data-testid="shloka-source-explanation-section"');
    expect(src).toContain('data-testid="explanation-lang-btn-en"');
    expect(src).toContain('data-testid="explanation-lang-btn-te"');
    expect(src).toContain('active.teluguExplanation');
  });
});
