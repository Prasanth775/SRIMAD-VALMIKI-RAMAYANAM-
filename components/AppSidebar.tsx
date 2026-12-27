"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Home,
  BookOpen,
  Scale,
  Lightbulb,
  Sun,
  Settings,
  Mic,
  ScrollText,
  MapPin,
  BookMarked,
  Award,
  HeartHandshake,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/translations";
import { Header } from "./Header";

const NityaPreranaPopup = dynamic(
  () => import("./NityaPreranaPopup").then((mod) => mod.NityaPreranaPopup),
  { ssr: false }
);
const GlobalVoiceAssistantModal = dynamic(
  () => import("./GlobalVoiceAssistantModal").then((mod) => mod.GlobalVoiceAssistantModal),
  { ssr: false }
);

interface NavItem {
  labelKey?: TranslationKey;
  label?: string;
  href: string;
  matchPrefix?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_ITEMS: NavItem[] = [
  { labelKey: "nav.home", href: "/", icon: Home },
  { labelKey: "nav.kandas", href: "/kandas", matchPrefix: "/kandas", icon: BookOpen },
  { labelKey: "nav.dharma", href: "/ask", matchPrefix: "/ask", icon: Scale },
  { labelKey: "nav.topics", href: "/topics", matchPrefix: "/topics", icon: Lightbulb },
  { labelKey: "nav.daily", href: "/daily", matchPrefix: "/daily", icon: Sun },
  { labelKey: "nav.sthothras", href: "/sthothras", matchPrefix: "/sthothras", icon: ScrollText },
  { labelKey: "nav.sriRamaKshethras", href: "/sri-rama-kshethras", matchPrefix: "/sri-rama-kshethras", icon: MapPin },
  { labelKey: "nav.sargaParayana", href: "/sarga-parayana-punya-phala", matchPrefix: "/sarga-parayana-punya-phala", icon: BookMarked },
  { labelKey: "nav.phalastuthi", href: "/phalastuthi", matchPrefix: "/phalastuthi", icon: Award },
  { labelKey: "nav.acknowledgement", href: "/acknowledgement", matchPrefix: "/acknowledgement", icon: HeartHandshake },
];

const RouteTransitionBar: React.FC = () => {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    setNavigating(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || !rawHref.startsWith("/") || rawHref.startsWith("/api/")) return;

      try {
        const nextUrl = new URL(anchor.href, window.location.origin);
        if (nextUrl.origin !== window.location.origin) return;
        const current = window.location.pathname + window.location.search;
        const next = nextUrl.pathname + nextUrl.search;
        if (current === next) return;
        setNavigating(true);
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  useEffect(() => {
    if (!navigating) return;
    const timer = window.setTimeout(() => setNavigating(false), 8000);
    return () => window.clearTimeout(timer);
  }, [navigating]);

  if (!navigating) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="spa-route-progress"
      className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-transparent pointer-events-none"
    >
      <div className="h-full w-2/3 bg-gradient-to-r from-[#B89550] via-[#E5C55D] to-[#8C6A18] animate-pulse transition-all duration-300" />
    </div>
  );
};

interface SidebarKandaItem {
  num: number;
  slug: string;
  name: string;
  bookTitle: string;
  description: string;
}

export const SIDEBAR_KANDAS: SidebarKandaItem[] = [
  {
    num: 1,
    slug: "bala-kanda",
    name: "Bala Kanda",
    bookTitle: "The Book of Youth",
    description:
      "The birth of Lord Rama, his childhood, education, journey with Sage Vishwamitra, and marriage to Sita.",
  },
  {
    num: 2,
    slug: "ayodhya-kanda",
    name: "Ayodhya Kanda",
    bookTitle: "The Book of Ayodhya",
    description:
      "Rama's preparations for coronation, his exile, Bharata's devotion, and Rama's departure to the forest.",
  },
  {
    num: 3,
    slug: "aranya-kanda",
    name: "Aranya Kanda",
    bookTitle: "The Book of the Forest",
    description:
      "Rama's life in the forest, encounters with sages and demons, the abduction of Sita, and the beginning of the search for her.",
  },
  {
    num: 4,
    slug: "kishkindha-kanda",
    name: "Kishkindha Kanda",
    bookTitle: "The Book of Kishkindha",
    description:
      "Rama's friendship with Sugriva, the defeat of Vali, and the search for Sita by the Vanara forces.",
  },
  {
    num: 5,
    slug: "sundara-kanda",
    name: "Sundara Kanda",
    bookTitle: "The Book of Beauty",
    description:
      "Hanuman's journey across the ocean, his discovery of Sita in Lanka, his message of hope, and his devotion to Rama.",
  },
  {
    num: 6,
    slug: "yuddha-kanda",
    name: "Yuddha Kanda",
    bookTitle: "The Book of War",
    description:
      "Rama's army reaches Lanka, the great battle with Ravana, Ravana's defeat, and the reunion of Rama and Sita.",
  },
  {
    num: 7,
    slug: "uttara-kanda",
    name: "Uttara Kanda",
    bookTitle: "The Book of Uttara",
    description:
      "The later events of Rama's reign, the story of Lava and Kusha, and the concluding events of Srimad Valmiki Ramayanam.",
  },
];

const SidebarNavLinks: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const pathname = usePathname() || "/";
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [kandasOpen, setKandasOpen] = useState<boolean>(() => pathname.startsWith("/kandas/"));
  // "ALL" = initial expanded state showing all 7 descriptions; string slug = only that Kanda expanded; null = all collapsed
  const [selectedKanda, setSelectedKanda] = useState<string | null>(() => {
    const m = pathname.match(/^\/kandas\/([^/]+)/);
    return m ? m[1] : "ALL";
  });
  const { t } = useI18n();
  const [globalVoiceOpen, setGlobalVoiceOpen] = useState(false);

  useEffect(() => {
    setPendingHref(null);
    const m = pathname.match(/^\/kandas\/([^/]+)/);
    if (m && SIDEBAR_KANDAS.some((k) => k.slug === m[1])) {
      setKandasOpen(true);
      setSelectedKanda(m[1]);
    }
  }, [pathname]);

  const effectivePath = pendingHref ?? pathname;

  const isActive = (item: NavItem) => {
    if (item.href === "/") return effectivePath === "/";
    if (item.matchPrefix) return effectivePath.startsWith(item.matchPrefix);
    return effectivePath === item.href;
  };

  return (
    <nav aria-label="Primary Sidebar Navigation" className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item);

        if (item.href === "/kandas") {
          return (
            <div key={item.labelKey || item.label} className="space-y-1">
              <div
                className={`flex items-center justify-between gap-1 rounded-xl text-sm font-serif transition-all ${
                  active
                    ? "bg-[#FFFDF7] dark:bg-[#2A1E1A] text-maroon-900 dark:text-[#F5EFE4] font-semibold border border-[#B89550]/50 shadow-sm"
                    : "text-maroon-800/85 dark:text-[#D7CBB8] hover:bg-[#FFFDF7]/70 dark:hover:bg-[#261B17] hover:text-maroon-950"
                }`}
              >
                <Link
                  href={item.href}
                  prefetch
                  onClick={() => {
                    if (item.href !== pathname) {
                      setPendingHref(item.href);
                    }
                    setKandasOpen((prev) => !prev);
                    onNavigate();
                  }}
                  className="flex-1 flex items-center gap-3 px-3.5 py-2.5 min-w-0"
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#B89550]" : "text-maroon-700/70 dark:text-[#B89550]/75"
                    }`}
                  />
                  <span className="leading-snug truncate">{t(item.labelKey!)}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setKandasOpen((prev) => !prev)}
                  aria-expanded={kandasOpen}
                  aria-label={t("sidebar.toggleKandas")}
                  data-testid="sidebar-kandas-toggle"
                  className="p-2 mr-1 rounded-lg text-[#8C6A18] dark:text-[#E5C55D] hover:bg-[#FAF5E9] dark:hover:bg-[#33241F] transition-colors shrink-0"
                >
                  {kandasOpen ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>

              {kandasOpen && (
                <div
                  data-testid="sidebar-kandas-accordion"
                  className="ml-3 pl-2.5 border-l border-[#B89550]/35 space-y-1 py-1"
                >
                  {SIDEBAR_KANDAS.map((kanda) => {
                    const kandaHref = `/kandas/${kanda.slug}`;
                    const isKandaRoute = effectivePath.startsWith(kandaHref);
                    const isExpanded =
                      selectedKanda === "ALL" || selectedKanda === kanda.slug;
                    const isHighlighted =
                      isKandaRoute || selectedKanda === kanda.slug;

                    return (
                      <Link
                        key={kanda.slug}
                        href={kandaHref}
                        prefetch
                        data-testid={`sidebar-kanda-${kanda.slug}`}
                        onClick={(e) => {
                          if (selectedKanda === kanda.slug) {
                            e.preventDefault();
                            setSelectedKanda(null);
                            return;
                          }
                          setSelectedKanda(kanda.slug);
                          if (kandaHref !== pathname) {
                            setPendingHref(kandaHref);
                          }
                          onNavigate();
                        }}
                        className={`block rounded-lg px-2.5 py-2 transition-all border ${
                          isHighlighted
                            ? "bg-[#FFFDF7] dark:bg-[#2A1E1A] border-[#B89550]/55 shadow-2xs"
                            : "border-transparent hover:bg-[#FFFDF7]/75 dark:hover:bg-[#261B17] hover:border-[#B89550]/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-cinzel text-xs font-bold text-[#4A2520] dark:text-[#F5EFE4] leading-tight">
                            {t(`kanda.${kanda.num}.name` as TranslationKey)}
                          </span>
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3 text-[#B89550] shrink-0" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#B89550]/75 shrink-0" />
                          )}
                        </div>

                        {isExpanded && (
                          <div
                            data-testid={`sidebar-kanda-desc-${kanda.slug}`}
                            className="mt-1 space-y-0.5"
                          >
                            <p className="font-serif text-[11px] font-semibold text-[#6E2028] dark:text-[#E5C55D]">
                              {t(`kanda.${kanda.num}.book` as TranslationKey)}
                            </p>
                            <p className="font-serif text-[11px] text-[#66564B] dark:text-[#D7CBB8] leading-snug">
                              {t(`kanda.${kanda.num}.desc` as TranslationKey)}
                            </p>
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        return (
          <Link
            key={item.labelKey || item.label}
            href={item.href}
            prefetch
            onClick={() => {
              if (item.href !== pathname) {
                setPendingHref(item.href);
              }
              onNavigate();
            }}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-serif transition-all ${
              active
                ? "bg-[#FFFDF7] dark:bg-[#2A1E1A] text-maroon-900 dark:text-[#F5EFE4] font-semibold border border-[#B89550]/50 shadow-sm"
                : "text-maroon-800/85 dark:text-[#D7CBB8] hover:bg-[#FFFDF7]/70 dark:hover:bg-[#261B17] hover:text-maroon-950"
            }`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#B89550]" : "text-maroon-700/70 dark:text-[#B89550]/75"}`} />
            <span className="leading-snug">{item.label ?? t(item.labelKey!)}</span>
          </Link>
        );
      })}
    </nav>
  );
};

export const AppSidebar: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();
  const [globalVoiceOpen, setGlobalVoiceOpen] = useState(false);

  // Lock background scrolling and support Escape key while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  const navContent = (
    <div className="flex flex-col h-full bg-[#FAF5E9]/95 dark:bg-[#191210] border-r border-[#B89550]/30 text-maroon-950 dark:text-[#F5EFE4]">
      {/* Brand Emblem */}
      <div className="px-5 py-6 border-b border-[#B89550]/25">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 group"
        >
          <div className="w-10 h-10 p-0.5 rounded-full bg-[#FFFDF7] dark:bg-[#261B17] border border-[#B89550]/60 flex items-center justify-center shadow-sm overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
            <img
              src="/images/bala-rama-logo.jpg"
              alt="Srimad Valmiki Ramayanam Logo"
              width={40}
              height={40}
              decoding="async"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div>
            <p className="font-cinzel text-sm font-bold tracking-wider text-maroon-900 dark:text-[#F5EFE4] leading-tight">
              {t("nav.brandTop")}
            </p>
            <p className="font-cinzel text-xs font-semibold tracking-widest text-[#8C6A18] dark:text-[#E5C55D]">
              {t("nav.brandBottom")}
            </p>
          </div>
        </Link>
      </div>

      {/* Navigation Links */}
      <Suspense fallback={<div className="flex-1 px-3 py-5" />}>
        <SidebarNavLinks onNavigate={() => setMobileOpen(false)} />
      </Suspense>

      {/* Relocated Icon-Only Settings & Voice Assistant Controls */}
      <div className="px-4 py-3 border-t border-[#B89550]/20 bg-[#FFFDF7]/60 dark:bg-[#1E1613]">
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/library"
            onClick={() => setMobileOpen(false)}
            aria-label={t("sidebar.settings")}
            title={t("sidebar.settings")}
            data-testid="source-grounded-settings-button"
            className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-[#FAF5E9] hover:bg-[#F3E9D2] dark:bg-[#261B17] dark:hover:bg-[#33241F] border border-[#B89550]/50 text-[#8C6A18] dark:text-[#E5C55D] shadow-xs transition-colors"
          >
            <Settings className="w-5 h-5" />
          </Link>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setGlobalVoiceOpen(true);
            }}
            aria-label={t("sidebar.voiceAssistant")}
            title={t("sidebar.voiceAssistant")}
            data-testid="source-grounded-voice-assistant-button"
            className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-[#FAF5E9] hover:bg-[#F3E9D2] dark:bg-[#261B17] dark:hover:bg-[#33241F] border border-[#B89550]/50 text-[#8C6A18] dark:text-[#E5C55D] shadow-xs transition-colors"
          >
            <Mic className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <Suspense fallback={null}>
        <RouteTransitionBar />
      </Suspense>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="lg:hidden fixed inset-0 z-50 flex h-[100dvh]"
        >
          <div className="w-72 max-w-[85vw] h-full shadow-xl overflow-y-auto overscroll-contain">
            {navContent}
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="flex-1 bg-maroon-950/35 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block lg:w-72 shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Main Content Area with Single Global Header */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          onMenuToggle={() => setMobileOpen((prev) => !prev)}
          mobileOpen={mobileOpen}
        />
        <div className="flex-1 flex flex-col">{children}</div>
      </div>
      <NityaPreranaPopup />
      {globalVoiceOpen && (
        <GlobalVoiceAssistantModal
          open={globalVoiceOpen}
          onClose={() => setGlobalVoiceOpen(false)}
        />
      )}
    </div>
  );
};
