"use client";

import React from "react";
import { useI18n } from "@/lib/i18n/I18nContext";

export const Footer: React.FC = () => {
  const { t } = useI18n();

  return (
    <footer className="w-full mt-4 sm:mt-5">
      {/* Ultra-Compact Regal Maroon & Gold Footer */}
      <div className="bg-gradient-to-r from-maroon-950 via-maroon-900 to-maroon-950 text-cream-50 py-2 sm:py-2.5 border-t border-gold-500 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-1.5">
          {/* Centered Compact Inspirational Quote */}
          <div className="max-w-xl mx-auto">
            <div className="relative rounded-lg bg-gradient-to-r from-cream-100 via-cream-50 to-cream-100 dark:from-[#1E1613] dark:via-[#261B17] dark:to-[#1E1613] border border-gold-500/50 px-3 py-2 sm:px-5 sm:py-2.5 text-center">
              <div className="absolute left-1.5 top-1.5 bottom-1.5 w-0.5 rounded-full bg-gold-500/40" />
              <div className="absolute right-1.5 top-1.5 bottom-1.5 w-0.5 rounded-full bg-gold-500/40" />

              <p className="font-serif italic text-sm sm:text-base text-maroon-900 dark:text-[#F5EFE4] font-semibold leading-snug">
                &ldquo;{t("footer.quote")}&rdquo;
              </p>
              <div className="mt-1 flex items-center justify-center gap-1.5">
                <span className="h-[1px] w-5 bg-gold-500" />
                <span className="font-cinzel text-[10px] uppercase tracking-widest text-maroon-700 dark:text-[#E5C55D] font-bold">
                  {t("footer.attribution")}
                </span>
                <span className="h-[1px] w-5 bg-gold-500" />
              </div>
            </div>
          </div>

          {/* Compact Branding & Salutation Strip */}
          <div className="pt-1.5 border-t border-gold-500/20 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-center sm:text-left">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 p-0.5 rounded-full bg-[#FFFDF7] border border-gold-400/70 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/images/bala-rama-logo.jpg"
                  alt="Srimad Valmiki Ramayanam Logo"
                  width={24}
                  height={24}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <div>
                <span className="font-cinzel font-bold text-xs sm:text-sm text-cream-50 tracking-wider">
                  {t("header.brand")}
                </span>
                <span className="hidden md:inline text-gold-300/40 mx-1.5">|</span>
                <span className="hidden md:inline text-[11px] text-cream-200/80 font-serif">
                  {t("footer.motto")}
                </span>
              </div>
            </div>

            <div
              data-testid="footer-lotus-mantra"
              className="flex items-center justify-center gap-2 sm:gap-2.5 text-[11px] sm:text-xs font-serif text-gold-300 max-w-full"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 32 24"
                className="w-4 h-3.5 sm:w-5 sm:h-4 text-gold-400 shrink-0"
                fill="none"
              >
                <path
                  d="M16 3C13.5 7 12.5 11.5 16 17C19.5 11.5 18.5 7 16 3Z"
                  fill="currentColor"
                  fillOpacity="0.9"
                />
                <path
                  d="M10.5 6.5C9.5 10.5 11 14.5 15.5 17.5C14 13 13 9.5 10.5 6.5Z"
                  fill="currentColor"
                  fillOpacity="0.7"
                />
                <path
                  d="M21.5 6.5C22.5 10.5 21 14.5 16.5 17.5C18 13 19 9.5 21.5 6.5Z"
                  fill="currentColor"
                  fillOpacity="0.7"
                />
                <path
                  d="M6 11C7.5 14.5 10.5 17.2 15 18.2C12 15.8 9.5 13.5 6 11Z"
                  fill="currentColor"
                  fillOpacity="0.5"
                />
                <path
                  d="M26 11C24.5 14.5 21.5 17.2 17 18.2C20 15.8 22.5 13.5 26 11Z"
                  fill="currentColor"
                  fillOpacity="0.5"
                />
                <path
                  d="M9 19.5C12.5 20.5 19.5 20.5 23 19.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-center leading-snug">{t("footer.salutation")}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 32 24"
                className="w-4 h-3.5 sm:w-5 sm:h-4 text-gold-400 shrink-0"
                fill="none"
              >
                <path
                  d="M16 3C13.5 7 12.5 11.5 16 17C19.5 11.5 18.5 7 16 3Z"
                  fill="currentColor"
                  fillOpacity="0.9"
                />
                <path
                  d="M10.5 6.5C9.5 10.5 11 14.5 15.5 17.5C14 13 13 9.5 10.5 6.5Z"
                  fill="currentColor"
                  fillOpacity="0.7"
                />
                <path
                  d="M21.5 6.5C22.5 10.5 21 14.5 16.5 17.5C18 13 19 9.5 21.5 6.5Z"
                  fill="currentColor"
                  fillOpacity="0.7"
                />
                <path
                  d="M6 11C7.5 14.5 10.5 17.2 15 18.2C12 15.8 9.5 13.5 6 11Z"
                  fill="currentColor"
                  fillOpacity="0.5"
                />
                <path
                  d="M26 11C24.5 14.5 21.5 17.2 17 18.2C20 15.8 22.5 13.5 26 11Z"
                  fill="currentColor"
                  fillOpacity="0.5"
                />
                <path
                  d="M9 19.5C12.5 20.5 19.5 20.5 23 19.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          <p
            data-testid="footer-copyright"
            className="pt-1 text-right text-[10px] sm:text-[11px] font-serif font-bold text-[#008000] tracking-wide"
          >
            © DLS Solutions, All Rights Reserved
          </p>
        </div>
      </div>
    </footer>
  );
};
