"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { BookOpen, ArrowRight, ChevronRight } from "lucide-react";
import type { KandaMetadata } from "@/lib/corpus/kanda-explorer";
import { useI18n } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { Footer } from "@/components/Footer";

const KANDA_IMAGE_CONFIG: Record<
  number,
  { src: string; objectPositionClass: string }
> = {
  1: { src: "/images/kandas/bala-kanda.jpg", objectPositionClass: "object-center" },
  2: { src: "/images/kandas/ayodhya-kanda.jpg", objectPositionClass: "object-center" },
  3: { src: "/images/kandas/aranya-kanda.jpg", objectPositionClass: "object-center" },
  4: { src: "/images/kandas/kishkindha-kanda.jpg", objectPositionClass: "object-center" },
  5: { src: "/images/kandas/sundara-kanda.jpg", objectPositionClass: "object-center" },
  6: { src: "/images/kandas/yuddha-kanda.jpg", objectPositionClass: "object-center" },
  7: { src: "/images/kandas/uttara-kanda.jpg", objectPositionClass: "object-[center_25%]" },
};

interface KandasClientProps {
  kandas: KandaMetadata[];
  totalSargas: number;
  totalShlokas: number;
  embedded?: boolean;
}

export const KandasClient: React.FC<KandasClientProps> = ({
  kandas,
  totalSargas,
  totalShlokas,
  embedded = false,
}) => {
  const { t } = useI18n();

  const content = (
    <div className={embedded ? "space-y-8" : "flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8"}>
      {!embedded && (
        <nav aria-label={t("kandas.breadcrumbLabel")} className="flex items-center gap-2 text-xs sm:text-sm font-serif text-maroon-800">
          <Link href="/" className="hover:text-[#B89550] transition-colors">
            {t("kandas.breadcrumbHome")}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#B89550]" />
          <span className="font-semibold text-maroon-900">{t("kandas.breadcrumbKandas")}</span>
        </nav>
      )}

      <header className="rounded-3xl bg-[#FFFDF7]/95 border border-[#B89550]/45 p-6 sm:p-8 shadow-sm space-y-2">
        <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-maroon-900">
          {t("kandas.title")}
        </h2>
        <p className="font-serif text-sm sm:text-base text-maroon-800/90 max-w-3xl">
          {t("kandas.subtitle", {
            sargas: totalSargas.toLocaleString(),
            shlokas: totalShlokas.toLocaleString(),
          })}
        </p>
      </header>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {kandas.map((kanda) => {
            const kandaName = t(`kanda.${kanda.kandaNumber}.name` as TranslationKey);
            const kandaBookTitle = t(`kanda.${kanda.kandaNumber}.book` as TranslationKey);
            const imageCfg = KANDA_IMAGE_CONFIG[kanda.kandaNumber];

            return (
              <Link
                key={kanda.kandaNumber}
                href={`/kandas/${kanda.slug}`}
                data-testid={`kanda-card-${kanda.kandaNumber}`}
                className="group rounded-3xl bg-[#FAF5E9]/95 dark:bg-[#261B17] hover:bg-[#FFFDF7] dark:hover:bg-[#1E1613] border-2 border-[#B89550]/50 hover:border-[#B89550] overflow-hidden shadow-sm hover:shadow-lg hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  {/* Full-Bleed Foreground HD Kanda Artwork Frame */}
                  {imageCfg && (
                    <div className="relative aspect-[5/4] w-full overflow-hidden border-b-2 border-[#B89550]/50 bg-[#FAF5E9] dark:bg-[#1E1613]">
                      <Image
                        src={imageCfg.src}
                        alt={`${kandaName} — ${kandaBookTitle}`}
                        data-testid={`kanda-card-image-${kanda.kandaNumber}`}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        quality={95}
                        className={`w-full h-full object-cover ${imageCfg.objectPositionClass} transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
                      />
                    </div>
                  )}

                  {/* Card Content */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/50 font-cinzel text-xs font-bold text-maroon-900 dark:text-[#F5EFE4] shadow-xs">
                        {t("kandas.kandaBadge", { num: kanda.kandaNumber })}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF7] dark:bg-[#1E1613] border border-[#B89550]/40 text-[11px] font-semibold text-[#8C6A18] dark:text-[#E5C55D]">
                        <BookOpen className="w-3 h-3" />
                        {t("kandas.sargasCount", { count: kanda.sargaCount })}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-cinzel text-xl font-bold text-maroon-900 dark:text-[#F5EFE4] group-hover:text-[#8C6A18] dark:group-hover:text-[#E5C55D] transition-colors">
                        {kandaName}
                      </h2>
                      <p
                        data-testid={`kanda-book-title-${kanda.kandaNumber}`}
                        className="font-serif italic text-xs sm:text-sm text-[#8C6A18] dark:text-[#E5C55D] mt-0.5"
                      >
                        {kandaBookTitle}
                      </p>
                    </div>

                    <p className="text-xs font-medium text-[#8C6A18] dark:text-[#E5C55D]">
                      <span className="font-sanskrit">{kanda.sanskritName}</span> ·{" "}
                      <span className="font-serif">{kanda.teluguName}</span>
                    </p>

                    <p className="font-serif text-xs sm:text-sm text-maroon-900/85 dark:text-[#D7CBB8] leading-relaxed line-clamp-3">
                      {t(`kanda.${kanda.kandaNumber}.desc` as TranslationKey)}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#B89550]/25 bg-[#FFFDF7]/60 dark:bg-[#1E1613]/70 flex items-center justify-between text-xs font-semibold text-[#8C6A18] dark:text-[#E5C55D]">
                  <span>{t("kandas.shlokasCount", { count: kanda.shlokaCount.toLocaleString() })}</span>
                  <span className="inline-flex items-center gap-1 group-hover:translate-x-1 motion-reduce:group-hover:translate-x-0 transition-transform">
                    {t("kandas.browseSargas")} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 flex flex-col">{content}</main>
      <Footer />
    </div>
  );
};
