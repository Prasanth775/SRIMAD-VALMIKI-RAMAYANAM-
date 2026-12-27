"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { en, type Dictionary, type TranslationKey } from "./dictionaries/en";
import {
  AVAILABLE_UI_LANGUAGES,
  DEFAULT_LANGUAGE,
  getLanguageOption,
  isAvailableUILanguage,
  resolveAvailableUILanguage,
  type LanguageOption,
  type SupportedLanguage,
} from "./languages";
import { translateFromDict } from "./format";
import { getLoadedDictionary, loadLanguageDictionary } from "./loadDictionary";

export const LANGUAGE_STORAGE_KEY = "rgpt_pref_lang";

interface I18nContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  languageOption: LanguageOption;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  languageOption: AVAILABLE_UI_LANGUAGES[0],
  t: (key, params) => translateFromDict(en, en, key, params),
});

function applyDocumentLanguageAttrs(lang: SupportedLanguage) {
  if (typeof document === "undefined") return;
  const opt = getLanguageOption(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = opt.dir;
}

export const I18nProvider: React.FC<{
  children: React.ReactNode;
  initialLanguage?: SupportedLanguage;
  initialDictionary?: Dictionary;
}> = ({ children, initialLanguage = DEFAULT_LANGUAGE, initialDictionary }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(initialLanguage);
  const [activeDict, setActiveDict] = useState<Dictionary>(
    () => initialDictionary ?? getLoadedDictionary(initialLanguage) ?? en
  );

  useEffect(() => {
    let cancelled = false;

    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isAvailableUILanguage(saved)) {
        const cached = getLoadedDictionary(saved);
        if (cached) {
          setActiveDict(cached);
          setLanguageState(saved);
          applyDocumentLanguageAttrs(saved);
        } else {
          void loadLanguageDictionary(saved)
            .then((dict) => {
              if (cancelled) return;
              setActiveDict(dict);
              setLanguageState(saved);
              applyDocumentLanguageAttrs(saved);
            })
            .catch(() => {
              if (cancelled) return;
              applyDocumentLanguageAttrs(initialLanguage);
            });
        }
      } else {
        setActiveDict(en);
        setLanguageState(DEFAULT_LANGUAGE);
        if (saved !== null) {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, DEFAULT_LANGUAGE);
        }
        applyDocumentLanguageAttrs(DEFAULT_LANGUAGE);
      }
    } catch {
      applyDocumentLanguageAttrs(DEFAULT_LANGUAGE);
    }

    return () => {
      cancelled = true;
    };
  }, [initialLanguage]);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    const resolved = resolveAvailableUILanguage(lang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, resolved);
    } catch {
      // ignore storage errors
    }

    const cached = getLoadedDictionary(resolved);
    if (cached) {
      setActiveDict(cached);
      setLanguageState(resolved);
      applyDocumentLanguageAttrs(resolved);
      return;
    }

    void loadLanguageDictionary(resolved)
      .then((dict) => {
        setActiveDict(dict);
        setLanguageState(resolved);
        applyDocumentLanguageAttrs(resolved);
      })
      .catch(() => {
        setActiveDict(en);
        setLanguageState(resolved);
        applyDocumentLanguageAttrs(resolved);
      });
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translateFromDict(activeDict, en, key, params),
    [activeDict]
  );

  const languageOption = getLanguageOption(language);

  return (
    <I18nContext.Provider value={{ language, setLanguage, languageOption, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
