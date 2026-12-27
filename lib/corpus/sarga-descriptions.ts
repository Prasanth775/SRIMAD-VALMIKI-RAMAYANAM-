import sargaDescriptionsData from "@/data/sargas/sarga-descriptions.json";

export interface SargaDescriptionEntry {
  kandaNumber: number;
  kandaSlug: string;
  sargaNumber: number;
  description: string;
}

const SARGA_DESCRIPTION_MAP = sargaDescriptionsData as Record<string, SargaDescriptionEntry>;

/**
 * Single source of truth for story-based Sarga brief descriptions across all 648 Sargas.
 * Used identically by both Sarga Cards (Kanda Sarga Explorer) and individual Sarga pages.
 */
export function getSargaDescription(kandaNumber: number, sargaNumber: number): string {
  const key = `${kandaNumber}.${sargaNumber}`;
  return SARGA_DESCRIPTION_MAP[key]?.description ?? "";
}

export function getAllSargaDescriptions(): Record<string, SargaDescriptionEntry> {
  return SARGA_DESCRIPTION_MAP;
}
