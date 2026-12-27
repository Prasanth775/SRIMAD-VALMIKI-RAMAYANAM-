import type { SupportedLanguage } from "./languages";
import { en, type Dictionary } from "./dictionaries/en";

const LOADED_DICTIONARIES: Partial<Record<SupportedLanguage, Dictionary>> = {
  en,
};

const INDIC_SOUTH_WEST = new Set<SupportedLanguage>(["te", "hi", "ta", "kn", "mr", "gu", "ml"]);
const INDIC_EAST_NORTH = new Set<SupportedLanguage>(["bn", "pa", "or", "as", "sa", "ur", "ne"]);
const EUROPEAN = new Set<SupportedLanguage>(["fr", "es", "de", "it", "pt", "ru", "nl", "tr"]);

export function getLoadedDictionary(lang: SupportedLanguage): Dictionary | undefined {
  return LOADED_DICTIONARIES[lang];
}

export function registerLoadedDictionary(lang: SupportedLanguage, dict: Dictionary): void {
  LOADED_DICTIONARIES[lang] = dict;
}

export async function loadLanguageDictionary(lang: SupportedLanguage): Promise<Dictionary> {
  const cached = LOADED_DICTIONARIES[lang];
  if (cached) return cached;

  if (INDIC_SOUTH_WEST.has(lang)) {
    const mod = await import("./dictionaries/indic-south-west");
    LOADED_DICTIONARIES.te = mod.te;
    LOADED_DICTIONARIES.hi = mod.hi;
    LOADED_DICTIONARIES.ta = mod.ta;
    LOADED_DICTIONARIES.kn = mod.kn;
    LOADED_DICTIONARIES.mr = mod.mr;
    LOADED_DICTIONARIES.gu = mod.gu;
    LOADED_DICTIONARIES.ml = mod.ml;
  } else if (INDIC_EAST_NORTH.has(lang)) {
    const mod = await import("./dictionaries/indic-east-north");
    LOADED_DICTIONARIES.bn = mod.bn;
    LOADED_DICTIONARIES.pa = mod.pa;
    LOADED_DICTIONARIES.or = mod.or;
    LOADED_DICTIONARIES.as = mod.as;
    LOADED_DICTIONARIES.sa = mod.sa;
    LOADED_DICTIONARIES.ur = mod.ur;
    LOADED_DICTIONARIES.ne = mod.ne;
  } else if (EUROPEAN.has(lang)) {
    const mod = await import("./dictionaries/european");
    LOADED_DICTIONARIES.fr = mod.fr;
    LOADED_DICTIONARIES.es = mod.es;
    LOADED_DICTIONARIES.de = mod.de;
    LOADED_DICTIONARIES.it = mod.it;
    LOADED_DICTIONARIES.pt = mod.pt;
    LOADED_DICTIONARIES.ru = mod.ru;
    LOADED_DICTIONARIES.nl = mod.nl;
    LOADED_DICTIONARIES.tr = mod.tr;
  } else {
    const mod = await import("./dictionaries/asian-global");
    LOADED_DICTIONARIES.ar = mod.ar;
    LOADED_DICTIONARIES.zh = mod.zh;
    LOADED_DICTIONARIES.ja = mod.ja;
    LOADED_DICTIONARIES.ko = mod.ko;
    LOADED_DICTIONARIES.id = mod.id;
    LOADED_DICTIONARIES.th = mod.th;
    LOADED_DICTIONARIES.si = mod.si;
  }

  return LOADED_DICTIONARIES[lang] ?? en;
}
