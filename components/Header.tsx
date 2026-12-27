"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Globe,
  Sun,
  Moon,
  Scale,
  Menu,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import { useTheme } from "@/lib/theme/ThemeContext";
import { GlobalSearchBar } from "./GlobalSearchBar";

const LanguageModal = dynamic(
  () => import("./LanguageModal").then((mod) => mod.LanguageModal),
  { ssr: false }
);
const VoiceAssistantModal = dynamic(
  () => import("./VoiceAssistantModal").then((mod) => mod.VoiceAssistantModal),
  { ssr: false }
);

export const OPEN_VOICE_ASSISTANT_EVENT = "rgpt:open-voice-assistant";

interface HeaderProps {
  onMenuToggle?: () => void;
  mobileOpen?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onMenuToggle, mobileOpen = false }) => {
  const { languageOption, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  useEffect(() => {
    const handleOpenVoice = () => setVoiceModalOpen(true);
    window.addEventListener(OPEN_VOICE_ASSISTANT_EVENT, handleOpenVoice);
    return () => window.removeEventListener(OPEN_VOICE_ASSISTANT_EVENT, handleOpenVoice);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FFFDF7]/95 dark:bg-[#1A1310]/95 border-b border-[#B89550]/35 shadow-sm transition-colors">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 py-2.5 sm:py-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center lg:items-start gap-x-2 gap-y-2 sm:gap-y-2.5 lg:gap-x-6 lg:gap-y-2">
            {/* ROW 1 LEFT: Menu (Mobile/Tablet) + Circular Logo + Single-Line Title + Subtitle */}
            <div className="relative min-h-[34px] sm:min-h-0 col-span-2 sm:col-span-1 col-start-1 row-start-1 flex items-center gap-1 sm:gap-2.5 min-w-0">
              {onMenuToggle && (
                <button
                  type="button"
                  onClick={onMenuToggle}
                  aria-label={t("header.menuToggle")}
                  title={t("header.menuToggle")}
                  data-testid="header-menu-toggle"
                  className="lg:hidden relative z-10 h-7 w-7 sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-xl border border-[#B89550]/45 bg-[#FAF5E9] dark:bg-[#261B17] text-maroon-900 dark:text-[#F5EFE4] hover:bg-[#F3E9D2] dark:hover:bg-[#33241F] transition-colors shrink-0"
                >
                  {mobileOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
                </button>
              )}

              <Link href="/" className="flex items-center gap-1 sm:gap-2.5 group min-w-0">
                <span className="relative z-10 w-6 h-6 sm:w-9 sm:h-9 p-0.5 rounded-full bg-[#FFFDF7] dark:bg-[#261B17] border border-[#B89550]/60 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src="/images/bala-rama-logo.jpg"
                    alt={t("header.brand")}
                    width={36}
                    height={36}
                    decoding="async"
                    className="w-full h-full object-contain rounded-full"
                  />
                </span>
                <span className="max-sm:absolute max-sm:left-1/2 max-sm:-translate-x-1/2 max-sm:text-center min-w-0">
                  <span className="flex items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5">
                    <span
                      aria-hidden="true"
                      className="font-serif text-[10px] sm:text-base font-semibold text-[#B89550] dark:text-[#E5C55D] leading-none shrink-0"
                    >
                      ॐ
                    </span>
                    <span className="font-cinzel text-[clamp(0.64rem,2.9vw,1rem)] sm:text-[clamp(0.85rem,3.4vw,1.35rem)] whitespace-nowrap sm:whitespace-normal lg:whitespace-nowrap font-bold tracking-tight sm:tracking-wide text-maroon-900 dark:text-[#F5EFE4] group-hover:text-[#8C6A18] dark:group-hover:text-[#E5C55D] transition-colors leading-tight">
                      {t("header.brand")}
                    </span>
                    <span
                      aria-hidden="true"
                      className="font-serif text-[10px] sm:text-base font-semibold text-[#B89550] dark:text-[#E5C55D] leading-none shrink-0"
                    >
                      ॐ
                    </span>
                  </span>
                  <span className="block text-center sm:text-left font-serif italic text-[10px] sm:text-[11px] font-medium text-[#8C6A18] dark:text-[#E5C55D] leading-snug">
                    {t("header.subtitle")}
                  </span>
                </span>
              </Link>
            </div>

            {/* Unified Right Controls Group:
                - Mobile/Tablet (<lg): `contents` places Theme+Language on Row 1 Right, and Dharma+Nitya on Row 2 full-width.
                - Desktop (lg+): `lg:flex` places Dharma+Nitya + Theme+Language together in Row 1 Right. */}
            <div className="contents lg:flex lg:items-center lg:gap-2 lg:col-start-2 lg:row-start-1">
              {/* ROW 2 RIGHT (Mobile) & ROW 1 RIGHT (Tablet/Desktop): Dark Mode + Translation */}
              <div className="col-start-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 lg:order-2 flex items-center justify-start sm:justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === "light" ? t("header.themeDark") : t("header.themeLight")}
                  title={theme === "light" ? t("header.themeDark") : t("header.themeLight")}
                  data-testid="header-theme-toggle"
                  className="h-8 w-8 sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-maroon-900 dark:text-[#E5C55D] hover:bg-[#F3E9D2] dark:hover:bg-[#33241F] transition-colors shrink-0"
                >
                  {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setLangModalOpen(true)}
                  aria-label={t("header.languageLabel")}
                  title={t("header.languageLabel")}
                  data-testid="header-language-button"
                  className="flex-1 sm:flex-initial justify-center min-h-[32px] sm:min-h-[36px] px-2 sm:px-3 py-1 sm:py-1.5 inline-flex items-center gap-1 sm:gap-1.5 rounded-xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-[10px] sm:text-xs font-serif font-semibold text-maroon-900 dark:text-[#F5EFE4] hover:border-[#B89550] hover:bg-[#F3E9D2] dark:hover:bg-[#33241F] transition-colors shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D] shrink-0" />
                  <span>{languageOption.nativeName}</span>
                </button>
              </div>

              {/* Mobile: contents places Dharma in Row 2 Left & Nitya in Row 3 Right.
                  Tablet (sm): 2-col Row 2. Desktop (lg): inline flex in Row 1 Right. */}
              <div className="contents sm:grid sm:grid-cols-2 sm:col-span-2 sm:row-start-2 lg:order-1 lg:flex items-center gap-2 w-full lg:w-auto">
                <Link
                  href="/ask"
                  aria-label={t("header.shortcutDharma")}
                  title={t("header.shortcutDharma")}
                  data-testid="header-shortcut-dharma"
                  className="col-start-1 row-start-2 w-full sm:w-auto min-h-[32px] sm:min-h-[38px] px-2.5 py-1 sm:py-1.5 inline-flex items-center justify-center lg:flex-col gap-1.5 lg:gap-0.5 rounded-xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-maroon-900 dark:text-[#F5EFE4] hover:border-[#B89550] hover:bg-[#F3E9D2] dark:hover:bg-[#33241F] transition-colors"
                >
                  <Scale className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D] shrink-0" />
                  <span className="text-[9.5px] sm:text-[11px] lg:text-[10px] font-serif font-semibold leading-tight text-center whitespace-nowrap sm:whitespace-normal">
                    {t("header.shortcutDharma")}
                  </span>
                </Link>

                <Link
                  href="/daily"
                  aria-label={t("header.shortcutNitya")}
                  title={t("header.shortcutNitya")}
                  data-testid="header-shortcut-nitya"
                  className="col-start-2 row-start-3 justify-self-end sm:justify-self-auto min-h-[36px] sm:min-h-[38px] px-1.5 sm:px-2.5 py-1 sm:py-1.5 inline-flex items-center justify-center lg:flex-col gap-1 sm:gap-1.5 lg:gap-0.5 rounded-xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-maroon-900 dark:text-[#F5EFE4] hover:border-[#B89550] hover:bg-[#F3E9D2] dark:hover:bg-[#33241F] transition-colors shrink-0"
                >
                  <Sun className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D] shrink-0" />
                  <span className="text-[9.5px] sm:text-[11px] lg:text-[10px] font-serif font-semibold leading-tight text-center whitespace-nowrap sm:whitespace-normal">
                    {t("header.shortcutNitya")}
                  </span>
                </Link>
              </div>
            </div>

            {/* ROW 3 LEFT (Mobile), ROW 3 FULL (Tablet), & ROW 2 LEFT (Desktop): Global Search Bar */}
            <div className="col-start-1 row-start-3 sm:col-span-2 sm:row-start-3 lg:col-span-1 lg:col-start-1 lg:row-start-2 lg:pl-[46px] w-full lg:max-w-2xl min-w-0">
              <GlobalSearchBar variant="desktop" />
            </div>
          </div>
        </div>
      </header>

      <LanguageModal open={langModalOpen} onClose={() => setLangModalOpen(false)} />
      <VoiceAssistantModal open={voiceModalOpen} onClose={() => setVoiceModalOpen(false)} />
    </>
  );
};
