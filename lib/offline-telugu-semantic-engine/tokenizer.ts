/**
 * Module 1: Sanskrit Tokenizer & Devanagari Normalizer
 */
export function normalizeSanskritToken(raw: string): string {
  const cleaned = (raw || "")
    .normalize("NFC")
    .replace(/[।॥\d०-९.,;:!?'"()\[\]{}\-—]/g, "")
    .trim();
  // Corpus JSONs sometimes leave a space before avagraha (e.g. "ये चाप्यन्ये ऽत्र" -> "ऽत्र")
  if (cleaned.startsWith("ऽ") && cleaned.length >= 2) {
    return "अ" + cleaned.slice(1);
  }
  return cleaned;
}

export function splitShlokaIntoHalves(sanskrit: string): {
  firstHalf: string;
  secondHalf: string;
} {
  const nfc = (sanskrit || "").normalize("NFC").replace(/॥[^॥]*॥/g, " ").trim();
  const dandaIdx = nfc.indexOf("।");
  if (dandaIdx === -1) {
    return { firstHalf: nfc, secondHalf: "" };
  }
  return {
    firstHalf: nfc.slice(0, dandaIdx).trim(),
    secondHalf: nfc.slice(dandaIdx + 1).replace(/[।॥]/g, " ").trim(),
  };
}

const INTERNAL_VISARGA_PREFIXES = /^(?:दुः|निः|अन्तः|बहिः|पुनः|प्रादुः|चतुः|अधः|पुरः|नमः|तिरः|आविः)$/;

function splitConcatenatedDevanagari(norm: string): string[] {
  // Split dropped spaces after visarga (e.g. महात्मभिःमहर्षि) or final म् (e.g. आवृताम्द्विजोत्तमैः)
  const out: string[] = [];
  let remaining = norm;
  while (remaining.length > 0) {
    let splitAt = -1;
    for (let i = 1; i < remaining.length - 1; i++) {
      const ch = remaining[i];
      const next = remaining[i + 1];
      if (ch === "ः" && /[\u0905-\u0939]/.test(next)) {
        const prefix = remaining.slice(0, i + 1);
        if (!INTERNAL_VISARGA_PREFIXES.test(prefix)) {
          splitAt = i + 1;
          break;
        }
      }
      if (
        ch === "्" &&
        remaining[i - 1] === "म" &&
        i >= 3 &&
        /[\u0915-\u0939]/.test(next) &&
        !/[यरलवनमपफबभ]/.test(next)
      ) {
        const prefix = remaining.slice(0, i + 1);
        if (!prefix.endsWith("सम्") && !prefix.endsWith("किम्") && !prefix.endsWith("एवम्") && !prefix.endsWith("साम्")) {
          splitAt = i + 1;
          break;
        }
      }
    }
    if (splitAt === -1) {
      out.push(remaining);
      break;
    }
    out.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt);
  }
  return out;
}

export function tokenizeSanskritShloka(sanskrit: string): Array<{ surface: string; normalized: string }> {
  const nfc = (sanskrit || "").normalize("NFC");
  // Remove verse reference trailers such as ॥१-१-१॥
  const cleaned = nfc.replace(/॥[^॥]*॥/g, " ").replace(/[।॥]/g, " ");
  const rawParts = cleaned.split(/\s+/).filter(Boolean);
  const out: Array<{ surface: string; normalized: string }> = [];
  for (const part of rawParts) {
    const norm = normalizeSanskritToken(part);
    if (norm.length > 0 && /[\u0900-\u097F]/.test(norm)) {
      const pieces = splitConcatenatedDevanagari(norm);
      for (const piece of pieces) {
        out.push({ surface: piece, normalized: piece });
      }
    }
  }
  return out;
}
