import crypto from "node:crypto";

export const UNIVERSAL_ENGINE_VERSION = "universal-local-v1";

export type UniversalTranslationStatus =
  | "APPROVED"
  | "GENERATED"
  | "PARTIAL"
  | "PENDING_REVIEW"
  | "UNAVAILABLE";

export type TranslationContentType =
  | "shloka"
  | "story"
  | "explanation"
  | "life_lesson"
  | "answer"
  | "voice_response"
  | "general";

export interface UniversalCacheEntry<T> {
  key: string;
  sourceHash: string;
  sourceLanguage: string;
  targetLanguage: string;
  contentType: TranslationContentType;
  engineVersion: string;
  coordinate?: string;
  value: T;
  createdAt: string;
}

const MAX_CACHE_ENTRIES = 2000;
const memoryCache = new Map<string, UniversalCacheEntry<unknown>>();

export function computeTextSourceHash(text: string): string {
  return crypto
    .createHash("sha256")
    .update((text || "").trim(), "utf-8")
    .digest("hex");
}

export function buildUniversalCacheKey(params: {
  sourceHash: string;
  sourceLanguage: string;
  targetLanguage: string;
  contentType: TranslationContentType;
  coordinate?: string;
  engineVersion?: string;
}): string {
  const ver = params.engineVersion || UNIVERSAL_ENGINE_VERSION;
  const coord = params.coordinate || "none";
  return `${params.contentType}::${coord}::${params.sourceLanguage}->${params.targetLanguage}::${params.sourceHash}::${ver}`;
}

export function getUniversalCachedTranslation<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (hit.engineVersion !== UNIVERSAL_ENGINE_VERSION) {
    memoryCache.delete(key);
    return null;
  }
  // Refresh LRU order
  memoryCache.delete(key);
  memoryCache.set(key, hit);
  return hit.value as T;
}

export function setUniversalCachedTranslation<T>(
  entry: Omit<UniversalCacheEntry<T>, "engineVersion" | "createdAt">
): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(entry.key, {
    ...entry,
    engineVersion: UNIVERSAL_ENGINE_VERSION,
    createdAt: new Date().toISOString(),
  });
}

export function clearUniversalTranslationCache(): void {
  memoryCache.clear();
}

export function getUniversalCacheSize(): number {
  return memoryCache.size;
}
