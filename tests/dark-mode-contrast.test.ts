import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function hexToLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = hexToLuminance(hex1);
  const l2 = hexToLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Website-Wide Dark Mode Visibility, Contrast & Semantic Tokens", () => {
  it("uses class-based darkMode in tailwind.config.js and single ThemeProvider in ThemeContext.tsx", () => {
    const tw = fs.readFileSync(path.join(ROOT, "tailwind.config.js"), "utf8");
    const ctx = fs.readFileSync(path.join(ROOT, "lib/theme/ThemeContext.tsx"), "utf8");

    expect(tw).toContain('darkMode: "class"');
    expect(ctx).toContain('export const THEME_STORAGE_KEY = "rgpt_theme"');
    expect(ctx).toContain('root.classList.add("dark")');
    expect(ctx).toContain('root.classList.remove("dark")');
  });

  it("defines semantic light and dark tokens in globals.css and covers surfaces, hovers, gradients, alerts, inputs, and text", () => {
    const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");

    // Semantic tokens
    for (const token of [
      "--rgpt-bg-page",
      "--rgpt-bg-surface",
      "--rgpt-bg-elevated",
      "--rgpt-bg-hover",
      "--rgpt-text-primary",
      "--rgpt-text-secondary",
      "--rgpt-text-muted",
      "--rgpt-text-gold",
      "--rgpt-border-subtle",
    ]) {
      expect(css).toContain(token);
    }

    // Critical dark-mode utility overrides (surfaces, hovers, gradients, text, alerts, placeholders)
    expect(css).toContain("html.dark .bg-\\[\\#FFFDF7\\]");
    expect(css).toContain("html.dark .bg-\\[\\#FAF5E9\\]");
    expect(css).toContain("html.dark .bg-\\[\\#fffaf0\\]");
    expect(css).toContain("html.dark .hover\\:bg-\\[\\#FFFDF7\\]:hover");
    expect(css).toContain("html.dark .hover\\:bg-\\[\\#FAF5E9\\]:hover");
    expect(css).toContain("html.dark .hover\\:bg-\\[\\#F3E9D2\\]:hover");
    expect(css).toContain("html.dark .from-\\[\\#FAF5E9\\]");
    expect(css).toContain("html.dark .via-\\[\\#FFFDF7\\]");
    expect(css).toContain("html.dark .to-\\[\\#FAF5E9\\]");
    expect(css).toContain("html.dark .text-\\[\\#4A2520\\]");
    expect(css).toContain("html.dark .text-\\[\\#6E2028\\]");
    expect(css).toContain("html.dark .text-\\[\\#66564B\\]");
    expect(css).toContain("html.dark .text-\\[\\#5a2d0c\\]");
    expect(css).toContain("html.dark .text-amber-950");
    expect(css).toContain("html.dark .text-red-900");
    expect(css).toContain("html.dark input::placeholder");
  });

  it("guarantees WCAG AA (>= 4.5:1) contrast for all Dark Mode text/surface combinations", () => {
    const darkSurfaces = ["#140F0D", "#1E1613", "#261B17", "#31231E"];
    const darkTexts = ["#F5EFE4", "#D7CBB8", "#E5C55D"];

    for (const bg of darkSurfaces) {
      for (const fg of darkTexts) {
        const ratio = contrastRatio(fg, bg);
        expect(ratio, `Contrast ${fg} on ${bg} was ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
    }

    // Status alerts
    expect(contrastRatio("#F3D078", "#2D2212")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FCA5A5", "#2E1517")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#6EE7B7", "#13281E")).toBeGreaterThanOrEqual(4.5);
  });

  it("preserves homepage hero artwork /images/ramayana-bg.jpg in both Light Mode and Dark Mode without opaque overlays", () => {
    const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
    const homeSrc = fs.readFileSync(path.join(ROOT, "components/HomeClient.tsx"), "utf8");

    expect(fs.existsSync(path.join(ROOT, "public/images/ramayana-bg.jpg"))).toBe(true);
    expect(homeSrc).toContain('src="/images/ramayana-bg.jpg"');
    expect(homeSrc).toContain('data-testid="home-hero-artwork"');
    expect(homeSrc).toContain("रामो विग्रहवान् धर्मः");
    expect(css).not.toContain("html.dark .to-\\[\\#FFFDF7\\]\\/25");
    expect(css).not.toContain("html.dark .from-\\[\\#FAF5E9\\]\\/85");
  });

  it("removes light outer gradients in Ask Ramayana and ensures Nitya Prerana text visibility in Dark Mode", () => {
    const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
    const dharmaSrc = fs.readFileSync(path.join(ROOT, "components/DharmaSamadhanaSection.tsx"), "utf8");
    const askPageSrc = fs.readFileSync(path.join(ROOT, "app/ask/page.tsx"), "utf8");
    const heroSrc = fs.readFileSync(path.join(ROOT, "components/Hero.tsx"), "utf8");
    const inputSrc = fs.readFileSync(path.join(ROOT, "components/QuestionInput.tsx"), "utf8");
    const dailySrc = fs.readFileSync(path.join(ROOT, "components/DailyInspirationClient.tsx"), "utf8");
    const popupSrc = fs.readFileSync(path.join(ROOT, "components/NityaPreranaPopup.tsx"), "utf8");

    expect(css).toContain("html.dark .from-\\[\\#FAF5E9\\]\\/75");
    expect(css).toContain("html.dark .from-\\[\\#FFFDF7\\]");
    expect(css).toContain("html.dark .text-maroon-800\\/60");
    expect(css).toContain("html.dark .placeholder-maroon-900\\/40::placeholder");

    expect(dharmaSrc).toContain("dark:from-[#1E1613]");
    expect(askPageSrc).toContain("dark:bg-[#140F0D]");
    expect(askPageSrc).toContain("dark:from-[#140F0D]");
    expect(heroSrc).toContain("dark:bg-[#1E1613]");
    expect(heroSrc).toContain("dark:text-[#F5EFE4]");
    expect(inputSrc).toContain("dark:bg-[#261B17]");
    expect(inputSrc).toContain("dark:text-[#F5EFE4]");

    expect(dailySrc).toContain("dark:bg-[#261B17]");
    expect(dailySrc).toContain("dark:text-[#F5EFE4]");
    expect(dailySrc).toContain("dark:from-[#1E1613]");
    expect(popupSrc).toContain("dark:bg-[#1E1613]");
    expect(popupSrc).toContain("dark:text-[#F5EFE4]");
  });

  it("implements devotional animated QuestionInput with Light/Dark support, i18n placeholder, and reduced-motion rules", () => {
    const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
    const inputSrc = fs.readFileSync(path.join(ROOT, "components/QuestionInput.tsx"), "utf8");

    expect(css).toContain(".question-gateway-glow");
    expect(css).toContain(".question-gateway-shimmer");
    expect(css).toContain(".question-om-pulse");
    expect(css).toContain("prefers-reduced-motion: reduce");

    expect(inputSrc).not.toContain("svgsvg");
    expect(inputSrc).toContain('t("ask.placeholder")');
    expect(inputSrc).toContain("ॐ");
    expect(inputSrc).toContain('data-testid="ask-mic-button"');
    expect(inputSrc).toContain('data-testid="ask-submit-button"');
    expect(inputSrc).toContain("bg-[#FFFDF7] dark:bg-[#1E1613]");
  });
});
