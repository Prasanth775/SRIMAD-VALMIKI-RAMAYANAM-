"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Loader2, ArrowRight } from "lucide-react";
import type { GlobalSearchResultItem } from "@/lib/search/global-search";
import { useI18n } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/translations";

const SEARCH_CAT_KEYS: Record<string, TranslationKey> = {
  navigation: "search.cat.navigation",
  kanda: "search.cat.kanda",
  sarga: "search.cat.sarga",
  shloka: "search.cat.shloka",
  topic: "search.cat.topic",
  daily: "search.cat.daily",
  dharma: "search.cat.dharma",
};

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const cleanQ = query.replace(/\s+/g, " ").trim();
  if (!cleanQ) return <>{text}</>;
  const tokens = Array.from(
    new Set(
      cleanQ
        .split(/[\s.,;:!?'"()[\]{}<>/\\|—–-]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (tokens.length === 0) return <>{text}</>;

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = tokens.some((tk) => part.toLowerCase() === tk.toLowerCase());
        return isMatch ? (
          <mark key={idx} className="bg-[#E5C55D]/45 text-maroon-950 rounded px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        );
      })}
    </>
  );
}

interface GlobalSearchBarProps {
  variant: "desktop" | "mobile";
}

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({ variant }) => {
  const router = useRouter();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchResultItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastFetchedQueryRef = useRef<string>("");

  // Ctrl+K / Cmd+K global shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (variant === "desktop") {
          setIsOpen(true);
          inputRef.current?.focus();
        } else if (variant === "mobile") {
          setMobilePanelOpen(true);
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [variant]);

  // Click outside to close desktop dropdown
  useEffect(() => {
    if (variant !== "desktop" || !isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [variant, isOpen]);

  // Debounced local /api/search fetch
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      setActiveIndex(-1);
      lastFetchedQueryRef.current = "";
      return;
    }

    if (trimmed === lastFetchedQueryRef.current) return;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=16`);
        const data = await res.json();
        if (res.ok && data?.success) {
          lastFetchedQueryRef.current = trimmed;
          setResults(data.results || []);
          setActiveIndex(-1);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query]);

  const navigateToResult = useCallback(
    (item: GlobalSearchResultItem) => {
      setIsOpen(false);
      setMobilePanelOpen(false);
      router.push(item.href);
    },
    [router]
  );

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setActiveIndex(-1);
    lastFetchedQueryRef.current = "";
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      setMobilePanelOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (results.length > 0 ? Math.min(prev + 1, results.length - 1) : -1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (results.length > 0 ? Math.max(prev - 1, 0) : -1));
      return;
    }
    if (e.key === "Enter" && results.length > 0) {
      e.preventDefault();
      const chosen = activeIndex >= 0 ? results[activeIndex] : results[0];
      if (chosen) navigateToResult(chosen);
    }
  };

  const renderResultsList = () => {
    const trimmed = query.trim();
    if (!trimmed) return null;

    return (
      <div
        data-testid="global-search-results"
        className="max-h-[60vh] overflow-y-auto divide-y divide-[#B89550]/20"
      >
        {loading && results.length === 0 ? (
          <div className="px-4 py-5 text-center text-xs font-serif text-[#8C6A18] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t("search.searching")}</span>
          </div>
        ) : results.length === 0 ? (
          <div
            data-testid="global-search-empty"
            className="px-4 py-5 text-center text-xs font-serif text-maroon-800/80 dark:text-[#D7CBB8]"
          >
            {t("search.noResults", { query: trimmed })}
          </div>
        ) : (
          results.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToResult(item)}
                data-testid="global-search-result-item"
                className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-2.5 ${
                  isSelected
                    ? "bg-[#FAF5E9] dark:bg-[#2A1E1A]"
                    : "hover:bg-[#FAF5E9]/80 dark:hover:bg-[#261B17]"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 font-cinzel text-[9px] font-bold uppercase tracking-wider text-[#8C6A18] dark:text-[#E5C55D]">
                      {SEARCH_CAT_KEYS[item.category] ? t(SEARCH_CAT_KEYS[item.category]) : item.categoryLabel}
                    </span>
                    <span className="font-cinzel text-xs font-bold text-maroon-900 dark:text-[#F5EFE4] truncate">
                      <HighlightMatch text={item.title} query={trimmed} />
                    </span>
                  </div>
                  {item.subtitle && (
                    <p className="font-serif text-[11px] text-[#8C6A18] dark:text-[#E5C55D]/90">
                      {item.subtitle}
                    </p>
                  )}
                  {item.snippet && (
                    <p className="font-serif text-xs text-maroon-900/85 dark:text-[#D7CBB8] line-clamp-2">
                      <HighlightMatch text={item.snippet} query={trimmed} />
                    </p>
                  )}
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#8C6A18] shrink-0 mt-1" />
              </button>
            );
          })
        )}
      </div>
    );
  };

  if (variant === "mobile") {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setMobilePanelOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 60);
          }}
          aria-label={t("search.openLabel")}
          title={t("search.openLabel")}
          data-testid="global-search-mobile-trigger"
          className="h-8 w-8 inline-flex items-center justify-center rounded-xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/45 text-maroon-900 dark:text-[#E5C55D]"
        >
          <Search className="w-3.5 h-3.5" />
        </button>

        {mobilePanelOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("search.openLabel")}
            className="fixed inset-0 z-50 bg-maroon-950/40 backdrop-blur-xs flex items-start justify-center p-3 pt-16"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobilePanelOpen(false);
            }}
          >
            <div className="w-full max-w-md rounded-2xl bg-[#FFFDF7] dark:bg-[#1A1310] border border-[#B89550]/60 shadow-2xl overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#B89550]/30 bg-[#FAF5E9]/80 dark:bg-[#261B17]">
                <Search className="w-4 h-4 text-[#8C6A18] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={t("search.mobilePlaceholder")}
                  data-testid="global-search-mobile-input"
                  className="flex-1 min-w-0 bg-transparent text-sm font-serif text-maroon-950 dark:text-[#F5EFE4] placeholder:text-maroon-800/55 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label={t("search.clearLabel")}
                    className="p-1 text-maroon-800/70 hover:text-maroon-950"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobilePanelOpen(false)}
                  aria-label={t("search.closeLabel")}
                  className="px-2 py-1 rounded-lg text-xs font-serif font-semibold text-maroon-900 dark:text-[#F5EFE4]"
                >
                  {t("daily.close")}
                </button>
              </div>
              {renderResultsList()}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center gap-2 h-9 px-3 rounded-full bg-[#FAF5E9]/95 dark:bg-[#261B17] border border-[#B89550]/50 focus-within:border-[#8C6A18] transition-colors">
        <Search className="w-3.5 h-3.5 text-[#8C6A18] dark:text-[#E5C55D] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t("search.placeholder")}
          aria-label={t("search.openLabel")}
          data-testid="global-search-input"
          className="flex-1 min-w-0 bg-transparent text-xs font-serif text-maroon-950 dark:text-[#F5EFE4] placeholder:text-maroon-800/55 dark:placeholder:text-[#D7CBB8]/60 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={t("search.clearLabel")}
            data-testid="global-search-clear"
            className="p-0.5 text-maroon-800/70 hover:text-maroon-950 dark:text-[#D7CBB8]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-[#FFFDF7] dark:bg-[#1A1310] border border-[#B89550]/35 font-mono text-[9px] text-[#8C6A18] dark:text-[#E5C55D]">
            {t("search.shortcut")}
          </kbd>
        )}
      </div>

      {isOpen && query.trim().length > 0 && (
        <div className="absolute left-0 w-[calc(100vw-1.25rem)] max-w-[420px] sm:max-w-none sm:w-auto sm:right-0 top-full mt-1.5 z-50 rounded-2xl bg-[#FFFDF7] dark:bg-[#1A1310] border border-[#B89550]/60 shadow-2xl overflow-hidden text-left">
          {renderResultsList()}
        </div>
      )}
    </div>
  );
};
