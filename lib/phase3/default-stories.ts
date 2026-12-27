import teAuthoringData from "@/data/translations/te_authoring.json";
import type { Phase3DefaultStoriesFallback, Phase3DefaultStory } from "./types";

const DEFAULT_STORY_IDS = ["INC_001", "INC_020", "INC_002"] as const;

let cachedFallback: Phase3DefaultStoriesFallback | null = null;

/**
 * Builds the 3 verified default Valmiki Ramayana stories in fixed order
 * from the local pre-authored bilingual dataset (te_authoring.json):
 *   1. INC_001 — Jambavan reminds Hanuman of his strength (Kishkindha Kanda, Sarga 66, 4.66.7)
 *   2. INC_020 — Bharata's devotion to Rama and refusal of the throne (Ayodhya Kanda, Sarga 112, 2.112.21)
 *   3. INC_002 — Hanuman's perseverance in Ashoka Vatika to find Sita (Sundara Kanda, Sarga 13, 5.13.52)
 */
export function buildDefaultStoriesFallback(): Phase3DefaultStoriesFallback {
  if (cachedFallback) return cachedFallback;

  const teMap = (teAuthoringData as { incidents: Record<string, any> }).incidents || {};
  const stories: Phase3DefaultStory[] = [];

  DEFAULT_STORY_IDS.forEach((id, idx) => {
    const te = teMap[id];
    if (!te) return;

    const exactRef = Array.isArray(te.exactShlokaReferences)
      ? te.exactShlokaReferences[0] || ""
      : "";

    stories.push({
      rank: idx + 1,
      incidentId: id,
      titleEn: te.incidentTitle?.en || "",
      titleTe: te.incidentTitle?.te || te.incidentTitle?.en || "",
      kandaName: te.kanda || "",
      sargaNumber: String(te.sarga || ""),
      exactShlokaRef: exactRef,
      narrativeEn: te.completeStory?.en || "",
      narrativeTe: te.completeStory?.te || te.completeStory?.en || "",
      originalSanskritShloka: te.originalSanskritShloka || "",
      englishMeaning: te.shlokaMeaning?.en || "",
      teluguMeaning: te.shlokaMeaning?.te || te.shlokaMeaning?.en || "",
      lifeLessonEn: te.scripturalPrinciple?.en || "",
      lifeLessonTe: te.scripturalPrinciple?.te || te.scripturalPrinciple?.en || "",
    });
  });

  cachedFallback = {
    noticeEn:
      "Additional Valmiki Ramayana Stories for Inspiration — These three verified stories from Valmiki Ramayana are shared as general dharmic inspiration, not as a direct answer to your specific question.",
    noticeTe:
      "స్ఫూర్తి కోసం అదనపు వాల్మీకి రామాయణ కథలు — ఇవి మీ నిర్దిష్ట ప్రశ్నకు నేరుగా సమాధానం కాదు; సాధారణ ధార్మిక ప్రేరణ కోసం అందించిన మూడు ప్రామాణిక రామాయణ కథలు.",
    stories,
  };

  return cachedFallback;
}
