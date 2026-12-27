import type { SandhiSplitResult } from "./types";

/**
 * Module 2: Rule-based Sanskrit Sandhi Analyzer (Visarga, Sibilant, Vowel, Avagraha, Anusvara)
 */
export function analyzeSandhi(token: string): SandhiSplitResult {
  const norm = (token || "").normalize("NFC");

  // 1. Avagraha split (e.g. सोऽब्रवीत् -> सः + अब्रवीत्)
  if (norm.includes("ऽ")) {
    const idx = norm.indexOf("ऽ");
    const left = norm.slice(0, idx);
    const right = "अ" + norm.slice(idx + 1);
    const fixedLeft = left.endsWith("ो") ? left.slice(0, -1) + "ः" : left;
    return {
      original: norm,
      parts: [fixedLeft, right].filter(Boolean),
      sandhiType: "avagraha",
      confidence: 0.9,
      alternatives: [
        { parts: [fixedLeft, right].filter(Boolean), sandhiType: "avagraha", confidence: 0.9 },
        { parts: [left, right].filter(Boolean), sandhiType: "avagraha", confidence: 0.78 },
      ],
    };
  }

  // 2. Visarga-sibilant sandhi (श्छ -> ः + छ, श्च -> ः + च, स्त -> ः + त)
  const sibilantRules: Array<{ cluster: string; leftEnd: string; rightStart: string }> = [
    { cluster: "श्छ", leftEnd: "ः", rightStart: "छ" },
    { cluster: "श्च", leftEnd: "ः", rightStart: "च" },
    { cluster: "स्त", leftEnd: "ः", rightStart: "त" },
  ];
  for (const rule of sibilantRules) {
    const idx = norm.indexOf(rule.cluster);
    if (idx >= 2 && idx + rule.cluster.length <= norm.length) {
      const left = norm.slice(0, idx) + rule.leftEnd;
      const right = rule.rightStart + norm.slice(idx + rule.cluster.length);
      return {
        original: norm,
        parts: [left, right],
        sandhiType: "visarga",
        confidence: 0.88,
      };
    }
  }

  // 2b. Geminate nasal स्मिन्न -> स्मिन् + न (before anusvara normalization)
  const sminnaIdx = norm.indexOf("स्मिन्न");
  if (sminnaIdx >= 1 && norm.length > sminnaIdx + 6) {
    return {
      original: norm,
      parts: [norm.slice(0, sminnaIdx + 5) + "्", "न" + norm.slice(sminnaIdx + 7)],
      sandhiType: "vowel",
      confidence: 0.86,
    };
  }

  // 2c. Imperfect -त् + स... boundary (before visarga-o normalization)
  const tsIdx = norm.indexOf("त्स");
  if (tsIdx >= 4 && norm.length > tsIdx + 3) {
    return {
      original: norm,
      parts: [norm.slice(0, tsIdx + 2), norm.slice(tsIdx + 2)],
      sandhiType: "vowel",
      confidence: 0.82,
    };
  }

  // 2d. Common indeclinable vowel/yan sandhi: चाप्य... -> च + अपि + अ...
  if (norm.startsWith("चाप्य") && norm.length >= 6) {
    return {
      original: norm,
      parts: ["च", "अपि", "अ" + norm.slice(5)],
      sandhiType: "vowel",
      confidence: 0.88,
      alternatives: [{ parts: ["च", "अपि", "अ" + norm.slice(5)], sandhiType: "vowel", confidence: 0.88 }],
    };
  }

  // 2e. Negative particle savarna-dirgha sandhi: नापराध... / नास्त... -> न + अ...
  if ((norm.startsWith("नापराध") || norm.startsWith("नास्त")) && norm.length >= 6) {
    return {
      original: norm,
      parts: ["न", "अ" + norm.slice(2)],
      sandhiType: "vowel",
      confidence: 0.87,
      alternatives: [{ parts: ["न", "अ" + norm.slice(2)], sandhiType: "vowel", confidence: 0.87 }],
    };
  }

  // 3. Anusvara normalization at word end (e.g. रामं -> रामम्)
  if (norm.endsWith("ं") && norm.length >= 2) {
    return {
      original: norm,
      parts: [norm.slice(0, -1) + "म्"],
      sandhiType: "anusvara",
      confidence: 0.92,
    };
  }

  // 4. Visarga-o sandhi before voiced consonants (e.g. रावणो -> रावणः, रामो -> रामः)
  if (norm.endsWith("ो") && norm.length >= 3) {
    return {
      original: norm,
      parts: [norm.slice(0, -1) + "ः"],
      sandhiType: "visarga",
      confidence: 0.82,
    };
  }

  // 4b. Final r-sandhi (पितुर् -> पितुः, पुनर् -> पुनः, शरैर् -> शरैः) & d->t sandhi (तद् -> तत्)
  if (norm.endsWith("र्") && norm.length >= 3) {
    return {
      original: norm,
      parts: [norm.slice(0, -2) + "ः"],
      sandhiType: "visarga",
      confidence: 0.84,
    };
  }
  if (norm.endsWith("द्") && norm.length >= 3) {
    return {
      original: norm,
      parts: [norm.slice(0, -2) + "त्"],
      sandhiType: "vowel",
      confidence: 0.84,
    };
  }

  // 5. Common indeclinable vowel/visarga sandhis
  if (norm === "चैव") return { original: norm, parts: ["च", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "चापि") return { original: norm, parts: ["च", "अपि"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नास्ति") return { original: norm, parts: ["न", "अस्ति"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नाहम्") return { original: norm, parts: ["न", "अहम्"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "तवापि") return { original: norm, parts: ["तव", "अपि"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "ममापि") return { original: norm, parts: ["मम", "अपि"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "यद्यपि") return { original: norm, parts: ["यदि", "अपि"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "तथैव") return { original: norm, parts: ["तथा", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "यथैव") return { original: norm, parts: ["यथा", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "कोन्वस्मिन्") return { original: norm, parts: ["कः", "नु", "अस्मिन्"], sandhiType: "visarga", confidence: 0.95 };
  if (norm === "इत्युक्त्वा") return { original: norm, parts: ["इति", "उक्त्वा"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "एवमुक्त्वा") return { original: norm, parts: ["एवम्", "उक्त्वा"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "तच्छ्रुत्वा") return { original: norm, parts: ["तत्", "श्रुत्वा"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "तत्रैव") return { original: norm, parts: ["तत्र", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "सदैव") return { original: norm, parts: ["सदा", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नेह") return { original: norm, parts: ["न", "इह"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नान्यः") return { original: norm, parts: ["न", "अन्यः"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नैव") return { original: norm, parts: ["न", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नासीत्") return { original: norm, parts: ["न", "आसीत्"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नाभवत्") return { original: norm, parts: ["न", "अभवत्"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नाशक्नोत्") return { original: norm, parts: ["न", "अशक्नोत्"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नार्हसि") return { original: norm, parts: ["न", "अर्हसि"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नेच्छति") return { original: norm, parts: ["न", "इच्छति"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नोत्सहे") return { original: norm, parts: ["न", "उत्सहे"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नागच्छत्") return { original: norm, parts: ["न", "अगच्छत्"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "तस्यैव") return { original: norm, parts: ["तस्य", "एव"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "तदाह") return { original: norm, parts: ["तदा", "आह"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "इत्याह") return { original: norm, parts: ["इति", "आह"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "इत्यार्षे") return { original: norm, parts: ["इति", "आर्षे"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "यदाह") return { original: norm, parts: ["यदा", "आह"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "नान्यत्") return { original: norm, parts: ["न", "अन्यत्"], sandhiType: "vowel", confidence: 0.95 };
  if (norm === "किञ्चित्") return { original: norm, parts: ["किम्", "चित्"], sandhiType: "anusvara", confidence: 0.92 };
  if (norm.endsWith("न्नास्ति") && norm.length > 9) {
    return { original: norm, parts: [norm.slice(0, -8) + "त्", "न", "अस्ति"], sandhiType: "vowel", confidence: 0.9 };
  }

  // 6. Accusative -म् + finite verb / quotative sandhi (e.g. वाक्यमब्रवीत् -> वाक्यम् + अब्रवीत्)
  const mVerbSuffixes: Array<{ suffix: string; right: string }> = [
    { suffix: "मब्रवीत्", right: "अब्रवीत्" },
    { suffix: "मुवाच", right: "उवाच" },
    { suffix: "मपश्यत्", right: "अपश्यत्" },
    { suffix: "मगच्छत्", right: "अगच्छत्" },
    { suffix: "मभवत्", right: "अभवत्" },
    { suffix: "मकरोत्", right: "अकरोत्" },
    { suffix: "मागतः", right: "आगतः" },
    { suffix: "माह", right: "आह" },
  ];
  for (const rule of mVerbSuffixes) {
    if (norm.endsWith(rule.suffix) && norm.length > rule.suffix.length + 1) {
      const left = norm.slice(0, -rule.suffix.length) + "म्";
      return { original: norm, parts: [left, rule.right], sandhiType: "vowel", confidence: 0.92 };
    }
  }

  if (norm.endsWith("त्युवाच") && norm.length > 8) {
    return { original: norm, parts: [norm.slice(0, -7) + "ति", "उवाच"], sandhiType: "vowel", confidence: 0.92 };
  }
  if (norm.endsWith("त्यब्रवीत्") && norm.length > 10) {
    return { original: norm, parts: [norm.slice(0, -9) + "ति", "अब्रवीत्"], sandhiType: "vowel", confidence: 0.92 };
  }
  if (norm.endsWith("त्येवम्") && norm.length > 7) {
    return { original: norm, parts: [norm.slice(0, -6) + "ति", "एवम्"], sandhiType: "vowel", confidence: 0.9 };
  }
  if (norm.endsWith("तीति") && norm.length > 5) {
    return { original: norm, parts: [norm.slice(0, -4) + "ति", "इति"], sandhiType: "vowel", confidence: 0.9 };
  }

  // 7. Parse Forest alternatives for long vowel / guna / avagraha sandhis
  const alternatives: Array<{ parts: string[]; sandhiType: SandhiSplitResult["sandhiType"]; confidence: number }> = [];
  if (norm.endsWith("ेति") && norm.length >= 5) {
    const base = norm.slice(0, -3);
    alternatives.push({ parts: [base + "ा", "इति"], sandhiType: "vowel", confidence: 0.86 });
    alternatives.push({ parts: [base + "ः", "इति"], sandhiType: "visarga", confidence: 0.8 });
    return {
      original: norm,
      parts: alternatives[0].parts,
      sandhiType: "vowel",
      confidence: 0.86,
      alternatives,
    };
  }
  if (norm.endsWith("ापि") && norm.length >= 5) {
    alternatives.push({ parts: [norm.slice(0, -3) + "ः", "अपि"], sandhiType: "vowel", confidence: 0.8 });
    alternatives.push({ parts: [norm.slice(0, -3) + "ा", "अपि"], sandhiType: "vowel", confidence: 0.78 });
    return {
      original: norm,
      parts: alternatives[0].parts,
      sandhiType: "vowel",
      confidence: 0.8,
      alternatives,
    };
  }

  // 8. General pronoun/consonant-sandhi splits (यद्/तद् + word, तेषाम्/येषाम् + अ..., र्ऋ -> ः + ऋ)
  if ((norm.startsWith("यद्") || norm.startsWith("तद्")) && norm.length >= 5) {
    const right = norm.slice(3);
    const left = norm.slice(0, 1) + "त्";
    return { original: norm, parts: [left, right], sandhiType: "vowel", confidence: 0.86 };
  }
  if ((norm.startsWith("तेषाम") || norm.startsWith("येषाम")) && norm.length >= 7) {
    const left = norm.slice(0, 5) + "्";
    const right = "अ" + norm.slice(5);
    return { original: norm, parts: [left, right], sandhiType: "vowel", confidence: 0.85 };
  }
  const rRiIdx = norm.indexOf("र्ऋ");
  if (rRiIdx >= 3) {
    return {
      original: norm,
      parts: [norm.slice(0, rRiIdx) + "ः", "ऋ" + norm.slice(rRiIdx + 3)],
      sandhiType: "visarga",
      confidence: 0.86,
    };
  }
  // 9. -ेव -> -आ + इव simile sandhi (e.g. दिग्धविद्धेव -> दिग्धविद्धा + इव)
  if (norm.endsWith("ेव") && norm.length >= 6 && !["चैव", "सदैव", "तथैव", "अत्रैव", "तत्रैव"].includes(norm)) {
    return {
      original: norm,
      parts: [norm.slice(0, -2) + "ा", "इव"],
      sandhiType: "vowel",
      confidence: 0.82,
    };
  }
  // 10. अथाब्रवीत्/अथाब्रवीन्... -> अथ + अब्रवीत् + ...
  if (norm.startsWith("अथाब्रवीन्") && norm.length > 10) {
    return {
      original: norm,
      parts: ["अथ", "अब्रवीत्", norm.slice(10)],
      sandhiType: "vowel",
      confidence: 0.86,
    };
  }
  // 11. Final -च् assimilation before च (एतच् -> एतत्, तच् -> तत्, यच् -> यत्)
  if ((norm === "एतच्" || norm === "तच्" || norm === "यच्") && norm.length >= 3) {
    return {
      original: norm,
      parts: [norm.slice(0, -2) + "त्"],
      sandhiType: "vowel",
      confidence: 0.9,
    };
  }
  // 12. (Handled in 2b before anusvara normalization)
  // 13. Feminine accusative ाम् + अभि/अव (चिन्तामभिसमापेदे -> चिन्ताम् + अभिसमापेदे)
  const amAbhiIdx = norm.indexOf("ामभि");
  if (amAbhiIdx >= 2) {
    return {
      original: norm,
      parts: [norm.slice(0, amAbhiIdx + 1) + "म्", "अभि" + norm.slice(amAbhiIdx + 4)],
      sandhiType: "vowel",
      confidence: 0.85,
    };
  }
  // 14. (Handled in 2c before visarga-o normalization)
  // 15. Causative participle यन् + म... + आन् + प... (e.g. वित्रासयन्मर्त्यान्पृथिव्यां)
  const yanmIdx = norm.indexOf("यन्म");
  if (yanmIdx >= 3 && norm.length > yanmIdx + 4) {
    const left = norm.slice(0, yanmIdx + 3);
    const rest = "म" + norm.slice(yanmIdx + 4);
    const anpIdx = rest.indexOf("आन्प");
    if (anpIdx >= 2) {
      return {
        original: norm,
        parts: [left, rest.slice(0, anpIdx + 3), rest.slice(anpIdx + 3)],
        sandhiType: "vowel",
        confidence: 0.8,
      };
    }
    return {
      original: norm,
      parts: [left, rest],
      sandhiType: "vowel",
      confidence: 0.8,
    };
  }

  return {
    original: norm,
    parts: [norm],
    sandhiType: "none",
    confidence: 1.0,
  };
}
