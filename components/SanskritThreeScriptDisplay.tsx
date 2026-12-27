"use client";

import React, { useEffect, useState } from "react";
import { transliterateSanskritShloka } from "@/lib/transliteration/sanskrit-transliterator";
import { useI18n } from "@/lib/i18n/I18nContext";

interface SanskritThreeScriptDisplayProps {
  sanskrit: string;
  preferredLang?: string;
  compact?: boolean;
  sanskritTestId?: string;
  heading?: string;
  hideInternalToggle?: boolean;
  externalSelectedScript?: "en" | "te" | null;
}

export const SanskritThreeScriptDisplay: React.FC<SanskritThreeScriptDisplayProps> = ({
  sanskrit,
  preferredLang = "en",
  compact = false,
  sanskritTestId,
  heading,
  hideInternalToggle = false,
  externalSelectedScript,
}) => {
  const [selectedScript, setSelectedScript] = useState<"en" | "te">(
    preferredLang === "te" ? "te" : "en"
  );
  const { t } = useI18n();

  useEffect(() => {
    setSelectedScript(preferredLang === "te" ? "te" : "en");
  }, [preferredLang]);

  const scripts = transliterateSanskritShloka(sanskrit);
  const activeScript =
    externalSelectedScript !== undefined ? externalSelectedScript : selectedScript;
  const isTelugu = activeScript === "te";

  return (
    <div data-testid="three-script-transliteration" className={compact ? "space-y-2.5" : "space-y-4"}>
      <div
        data-testid="shloka-script-devanagari"
        className={
          compact
            ? "rounded-xl bg-[#FAF5E9]/60 border border-[#B89550]/25 p-3 space-y-1"
            : "rounded-2xl bg-[#FAF5E9]/70 border border-[#B89550]/30 p-5 space-y-2"
        }
      >
        <p className="text-[11px] font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
          {heading || t("shloka.sanskritDevanagari")}
        </p>
        <p
          data-testid={sanskritTestId}
          lang="sa"
          className={`font-sanskrit text-maroon-950 whitespace-pre-line rgpt-wrap-safe ${
            compact ? "text-sm sm:text-base leading-relaxed" : "text-[clamp(1rem,3.6vw,1.25rem)] leading-loose"
          }`}
        >
          {scripts.formattedDevanagari}
        </p>
      </div>

      {/* Two-Option Script Toggle: English (Roman/IAST) or తెలుగు (Telugu Script) */}
      {!hideInternalToggle && (
        <div
          role="group"
          aria-label={t("shloka.scriptGroupLabel")}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            data-testid="shloka-script-lang-en"
            aria-pressed={activeScript === "en"}
            onClick={() => setSelectedScript("en")}
            className={`px-4 py-1.5 rounded-full font-cinzel text-xs font-bold transition-colors ${
              activeScript === "en"
                ? "bg-[#B89550] text-[#FFFDF7] shadow-2xs"
                : "bg-[#FAF5E9] hover:bg-[#F3E9D2] border border-[#B89550]/50 text-maroon-900"
            }`}
          >
            English
          </button>
          <button
            type="button"
            data-testid="shloka-script-lang-te"
            aria-pressed={activeScript === "te"}
            onClick={() => setSelectedScript("te")}
            className={`px-4 py-1.5 rounded-full font-cinzel text-xs font-bold transition-colors ${
              activeScript === "te"
                ? "bg-[#B89550] text-[#FFFDF7] shadow-2xs"
                : "bg-[#FAF5E9] hover:bg-[#F3E9D2] border border-[#B89550]/50 text-maroon-900"
            }`}
          >
            తెలుగు
          </button>
        </div>
      )}

      {/* Render ONLY the selected transliteration script when active */}
      {activeScript !== null && (
        <div
          data-testid={isTelugu ? "shloka-script-telugu" : "shloka-script-iast"}
          className={`rounded-xl bg-[#FFFDF7] border border-[#B89550]/40 ${
            compact ? "p-3 space-y-1" : "p-4 space-y-1.5"
          }`}
        >
          <p className="text-[10px] font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
            {isTelugu
              ? "Sanskrit in Telugu Script (తెలుగు లిపి · Transliteration)"
              : "Sanskrit in English Letters (Roman / IAST Transliteration)"}
          </p>
          <p
            className={`text-maroon-950 leading-relaxed whitespace-pre-line ${
              compact ? "text-xs sm:text-sm" : "text-sm sm:text-base"
            } ${isTelugu ? "font-serif" : "font-serif italic"}`}
          >
            {isTelugu ? scripts.telugu : scripts.iast}
          </p>
        </div>
      )}

      {scripts.unsupportedCharacters.length > 0 && (
        <p className="text-[11px] font-serif text-amber-900">
          Unsupported Sanskrit characters preserved as-is: {scripts.unsupportedCharacters.join(" ")}
        </p>
      )}
    </div>
  );
};
