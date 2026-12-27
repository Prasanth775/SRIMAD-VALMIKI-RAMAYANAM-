import type { Dictionary, TranslationKey } from "./dictionaries/en";

export function translateFromDict(
  dict: Dictionary,
  enDict: Dictionary,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  let template = dict[key] ?? enDict[key] ?? String(key);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }
  return template;
}
