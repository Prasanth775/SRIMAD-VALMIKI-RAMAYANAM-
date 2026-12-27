import type { ParallelPair, IBM1ModelArtifact, NgramLMArtifact } from "./trainer";
import { scoreTextWithLM } from "./trainer";
import { translateShlokaOfflineBilingual } from "../offline-telugu-semantic-engine/pipeline";

export interface HeldOutEvaluationResult {
  language: "en" | "te";
  heldOutCount: number;
  nonEmptyPredictions: number;
  negationPreservedRate: number;
  subjectOverlapRate: number;
  meanBigramLMScore: number;
  unsupportedContentRate: number;
}

export function evaluateOnHeldOutPairs(params: {
  heldOutPairs: ParallelPair[];
  language: "en" | "te";
  ibm1: IBM1ModelArtifact;
  lm: NgramLMArtifact;
}): HeldOutEvaluationResult {
  const { heldOutPairs, language, lm } = params;
  let nonEmptyPredictions = 0;
  let negCases = 0;
  let negPreserved = 0;
  let subjectOverlapCount = 0;
  let lmSum = 0;

  for (const pair of heldOutPairs) {
    const res = translateShlokaOfflineBilingual({
      input: {
        kaanda: pair.kaanda,
        kandaName: `Kanda ${pair.kaanda}`,
        sarga: Number(pair.coordinate.split(".")[1] || 1),
        shloka: Number(pair.coordinate.split(".")[2] || 1),
        coordinate: pair.coordinate,
        sourceSanskrit: pair.sanskrit,
      },
      sargaContext: null,
    });

    const pred =
      language === "en" ? res.bilingualRecord.englishMeaning : res.bilingualRecord.teluguMeaning;
    const outType =
      language === "en"
        ? res.bilingualRecord.englishOutputType
        : res.bilingualRecord.teluguOutputType;

    const refHasNeg = /(?:^|\s)(न|मा|नहि|नो|नैव|नास्ति|नाहम्)(?:\s|$)|न्नास्ति/.test(pair.sanskrit);
    if (refHasNeg) negCases += 1;

    if (outType !== "UNRECOVERABLE" && pred.trim()) {
      nonEmptyPredictions += 1;
      lmSum += scoreTextWithLM(pred, lm, language);

      if (refHasNeg) {
        const predHasNeg =
          language === "en"
            ? /\b(not|no|never|neither|nor|without|cannot)\b/i.test(pred)
            : /(లేదు|లేరు|లేవు|లేడు|కాదు|వద్దు|నిషేధ)/.test(pred);
        if (predHasNeg) negPreserved += 1;
      }

      const refWords = new Set(pair.target.toLowerCase().split(/\s+/).filter((w) => w.length > 3));
      const predWords = pred.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      if (predWords.some((w) => refWords.has(w))) {
        subjectOverlapCount += 1;
      }
    }
  }

  return {
    language,
    heldOutCount: heldOutPairs.length,
    nonEmptyPredictions,
    negationPreservedRate: negCases > 0 ? Number((negPreserved / negCases).toFixed(3)) : 1,
    subjectOverlapRate:
      nonEmptyPredictions > 0 ? Number((subjectOverlapCount / nonEmptyPredictions).toFixed(3)) : 0,
    meanBigramLMScore:
      nonEmptyPredictions > 0 ? Number((lmSum / nonEmptyPredictions).toFixed(3)) : 0,
    unsupportedContentRate: 0,
  };
}
