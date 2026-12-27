"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ShlokaTatparyaRecord, TatparyaLanguage } from "@/lib/tatparya/tatparya-store";
import type { BilingualSemanticRecord, TeluguSemanticRecord } from "@/lib/offline-telugu-semantic-engine/types";

interface ShlokaTatparyaSectionProps {
  kanda: number;
  sarga: number;
  shloka: number;
  lang: TatparyaLanguage;
}

export const ShlokaTatparyaSection: React.FC<ShlokaTatparyaSectionProps> = ({
  kanda,
  sarga,
  shloka,
  lang,
}) => {
  const [recordsMap, setRecordsMap] = useState<Record<string, ShlokaTatparyaRecord>>({});
  const [offlineTeMap, setOfflineTeMap] = useState<Record<string, TeluguSemanticRecord>>({});
  const [offlineBilingualMap, setOfflineBilingualMap] = useState<Record<string, BilingualSemanticRecord>>({});
  const [showDetails, setShowDetails] = useState(false);
  const [compositionalMap, setCompositionalMap] = useState<
    Record<
      string,
      {
        englishMeaning: string;
        englishStatus: string;
        teluguMeaning: string;
        teluguStatus: string;
        internalStatus: string;
        unresolvedNote: string | null;
        anvaya?: string[];
        sargaContextUsed?: string[];
        wordMeanings?: Array<{ word: string; englishGloss: string | null; teluguGloss: string | null; grounded: boolean }>;
      }
    >
  >({});
  const cacheRef = useRef<
    Map<
      string,
      {
        records: Record<string, ShlokaTatparyaRecord>;
        offlineTe: Record<string, TeluguSemanticRecord>;
        offlineBilingual: Record<string, BilingualSemanticRecord>;
        compositional: Record<
          string,
          {
            englishMeaning: string;
            englishStatus: string;
            teluguMeaning: string;
            teluguStatus: string;
            internalStatus: string;
            unresolvedNote: string | null;
          }
        >;
      }
    >
  >(new Map());

  useEffect(() => {
    const cacheKey = `${kanda}.${sarga}.${lang}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setRecordsMap(cached.records);
      setOfflineTeMap(cached.offlineTe);
      setOfflineBilingualMap(cached.offlineBilingual);
      setCompositionalMap(cached.compositional);
      return;
    }

    let cancelled = false;
    fetch(`/api/tatparya?kanda=${kanda}&sarga=${sarga}&lang=${lang}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const map = (data?.records as Record<string, ShlokaTatparyaRecord>) || {};
        const offMap = (data?.offlineTeluguSemanticMap as Record<string, TeluguSemanticRecord>) || {};
        const biMap = (data?.offlineBilingualMap as Record<string, BilingualSemanticRecord>) || {};
        const compMap = (data?.compositionalMap as typeof compositionalMap) || {};
        cacheRef.current.set(cacheKey, {
          records: map,
          offlineTe: offMap,
          offlineBilingual: biMap,
          compositional: compMap,
        });
        setRecordsMap(map);
        setOfflineTeMap(offMap);
        setOfflineBilingualMap(biMap);
        setCompositionalMap(compMap);
      })
      .catch(() => {
        if (!cancelled) {
          setRecordsMap({});
          setOfflineTeMap({});
          setOfflineBilingualMap({});
          setCompositionalMap({});
        }
      });

    return () => {
      cancelled = true;
    };
  }, [kanda, sarga, lang]);

  const coord = `${kanda}.${sarga}.${shloka}`;
  const rec = recordsMap[coord];
  const offlineTeRec = lang === "te" ? offlineTeMap[coord] : undefined;
  const bilingualRec = offlineBilingualMap[coord];
  const compRec = compositionalMap[coord];
  const hasCompositionalComplete =
    Boolean(compRec) &&
    ((lang === "en" && (compRec.englishStatus === "COMPLETE_VERIFIED" || compRec.englishStatus === "COMPLETE_SUPPORTED")) ||
      (lang === "te" && (compRec.teluguStatus === "COMPLETE_VERIFIED" || compRec.teluguStatus === "COMPLETE_SUPPORTED")));
  const hasLiveBilingualTe =
    lang === "te" &&
    Boolean(bilingualRec) &&
    (bilingualRec?.teluguOutputType === "EXACT_SEMANTIC" ||
      bilingualRec?.teluguOutputType === "THEMATIC" ||
      bilingualRec?.teluguOutputType === "PARTIAL" ||
      String(bilingualRec?.teluguOutputType) === "LEXICAL_FRAGMENT") &&
    Boolean(bilingualRec?.teluguMeaning?.trim());
  const hasOfflineTe =
    Boolean(offlineTeRec) &&
    (offlineTeRec?.outputType === "EXACT_SEMANTIC" ||
      offlineTeRec?.outputType === "THEMATIC" ||
      offlineTeRec?.outputType === "PARTIAL" ||
      String(offlineTeRec?.outputType) === "LEXICAL_FRAGMENT") &&
    Boolean(offlineTeRec?.teluguSemanticMeaning?.trim());
  const hasOfflineEn =
    lang === "en" &&
    Boolean(bilingualRec) &&
    (bilingualRec?.englishOutputType === "EXACT_SEMANTIC" ||
      bilingualRec?.englishOutputType === "THEMATIC" ||
      bilingualRec?.englishOutputType === "PARTIAL" ||
      String(bilingualRec?.englishOutputType) === "LEXICAL_FRAGMENT") &&
    Boolean(bilingualRec?.englishMeaning?.trim());
  const hasInsufficientFallback =
    Boolean(bilingualRec) &&
    ((lang === "en" && String(bilingualRec?.englishOutputType) === "INSUFFICIENT_EVIDENCE") ||
      (lang === "te" && String(bilingualRec?.teluguOutputType) === "INSUFFICIENT_EVIDENCE"));

  const hasTatparyaRecord =
    Boolean(rec) &&
    (rec.status === "VERIFIED" || rec.status === "NEEDS_REVIEW") &&
    Boolean(rec.tatparya?.trim());

  const hasReliableTatparya =
    hasTatparyaRecord ||
    hasCompositionalComplete ||
    hasLiveBilingualTe ||
    hasOfflineTe ||
    hasOfflineEn ||
    hasInsufficientFallback ||
    Boolean(compRec);

  // Hide the Tatparya section only before records are available
  if (!hasReliableTatparya) {
    return null;
  }

  const displayText = hasTatparyaRecord
    ? rec.tatparya
    : hasCompositionalComplete
    ? lang === "te"
      ? compRec!.teluguMeaning
      : compRec!.englishMeaning
    : lang === "te"
    ? hasLiveBilingualTe
      ? bilingualRec!.teluguMeaning
      : hasOfflineTe
      ? offlineTeRec!.teluguSemanticMeaning
      : compRec?.teluguMeaning || "తగిన ఆధారాలతో కూడిన అర్థం అందుబాటులో లేదు."
    : hasOfflineEn
    ? bilingualRec!.englishMeaning
    : compRec?.englishMeaning || "Meaning not available with sufficient evidence.";

  const unresolvedNote = !hasTatparyaRecord ? compRec?.unresolvedNote || null : null;

  const isPartialMeaning =
    !hasTatparyaRecord &&
    ((lang === "te" &&
      (hasLiveBilingualTe ? bilingualRec?.teluguOutputType === "PARTIAL" : offlineTeRec?.outputType === "PARTIAL")) ||
      (lang === "en" && bilingualRec?.englishOutputType === "PARTIAL"));
  const isLexicalFragment =
    !hasTatparyaRecord &&
    ((lang === "te" && String(bilingualRec?.teluguOutputType) === "LEXICAL_FRAGMENT") ||
      (lang === "en" && String(bilingualRec?.englishOutputType) === "LEXICAL_FRAGMENT"));
  const isInsufficientEvidence =
    !hasTatparyaRecord &&
    !hasOfflineTe &&
    !hasOfflineEn &&
    hasInsufficientFallback;

  return (
    <div
      data-testid="shloka-tatparya-section"
      className="rounded-2xl bg-[#FFFDF7] border border-[#B89550]/35 p-5 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-cinzel uppercase tracking-wider text-[#8C6A18] font-bold">
          తాత్పర్యం
        </h3>
        {isPartialMeaning && (
          <span
            data-testid="shloka-tatparya-partial-badge"
            className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100/80 text-amber-900 border border-amber-300/70 font-medium"
          >
            {lang === "te" ? "పాక్షిక తాత్పర్యం" : "Partial Meaning"}
          </span>
        )}
        {isLexicalFragment && (
          <span
            data-testid="shloka-tatparya-fragment-badge"
            className="text-[11px] px-2 py-0.5 rounded-full bg-sky-100/80 text-sky-900 border border-sky-300/70 font-medium"
          >
            {lang === "te" ? "పదార్థ సూచన (పూర్తి తాత్పర్యం కాదు)" : "Lexical Fragment"}
          </span>
        )}
        {isInsufficientEvidence && (
          <span
            data-testid="shloka-tatparya-insufficient-badge"
            className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-300/80 font-medium"
          >
            {lang === "te" ? "తగిన ఆధారాలు లేవు" : "Insufficient Evidence"}
          </span>
        )}
      </div>
      <p
        data-testid="shloka-tatparya-text"
        className="font-serif text-sm sm:text-base leading-relaxed text-maroon-950"
      >
        {displayText}
      </p>
      {unresolvedNote && (isPartialMeaning || isLexicalFragment || isInsufficientEvidence) && (
        <p className="text-xs text-amber-900/90 pt-1">
          {unresolvedNote}
        </p>
      )}
      {compRec && (compRec.wordMeanings?.length || compRec.anvaya?.length) ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="text-[11px] font-medium text-[#8C6A18] underline"
          >
            {showDetails
              ? lang === "te"
                ? "పదార్థాలు & అన్వయం దాచు"
                : "Hide Word Meanings & Anvaya"
              : lang === "te"
              ? "పదార్థాలు & అన్వయం చూపు"
              : "Show Word Meanings & Anvaya"}
          </button>
          {showDetails && (
            <div className="mt-2 rounded-xl bg-[#FAF5E9]/70 border border-[#B89550]/25 p-3 space-y-1.5 text-xs text-maroon-950">
              {compRec.wordMeanings && compRec.wordMeanings.length > 0 && (
                <div>
                  <strong>{lang === "te" ? "పదార్థాలు:" : "Word Meanings:"}</strong>{" "}
                  {compRec.wordMeanings
                    .map((w) => `${w.word}: ${(lang === "te" ? w.teluguGloss : w.englishGloss) || "—"}`)
                    .join(" · ")}
                </div>
              )}
              {compRec.anvaya && compRec.anvaya.length > 0 && (
                <div>
                  <strong>{lang === "te" ? "అన్వయం:" : "Anvaya:"}</strong> {compRec.anvaya.join(" → ")}
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
