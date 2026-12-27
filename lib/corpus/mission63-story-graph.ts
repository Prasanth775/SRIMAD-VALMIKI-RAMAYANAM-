import { analyzeEnglishLayer1, runEngine1EnglishSemantic } from "./mission56-universal-engine";
import { CHAR_TO_TELUGU } from "./mission57-partial-engine";

export interface ShlokaInputRecord {
  coordinate: string;
  kanda: number;
  kandaName: string;
  sarga: number;
  shloka: number;
  uploadedSanskrit: string;
  englishExplanation: string;
  englishTranslation?: string;
  teluguExplanation?: string;
  matchType?: string;
}

export interface DialogueTurn {
  coordinate: string;
  speaker: string | null;
  listener: string | null;
  speechVerb: string;
}

export interface SargaStoryNode {
  sargaKey: string; // e.g. "4.11"
  kanda: number;
  kandaName: string;
  sarga: number;
  shlokaCount: number;
  dominantCharacters: string[];
  dominantLocations: string[];
  dominantThemes: string[];
  dialogueTurns: DialogueTurn[];
  incidentSummaryTe: string;
}

export interface StoryContinuityEdge {
  fromCoord: string;
  toCoord: string;
  relation: "NEXT_IN_SARGA" | "DIALOGUE_CONTINUITY" | "SHARED_CHARACTER_EVENT";
  sharedCharacters: string[];
}

export interface RamayanaStoryGraph {
  sargas: Map<string, SargaStoryNode>;
  coordToPrev: Map<string, string>;
  coordToNext: Map<string, string>;
  coordToDialogue: Map<string, DialogueTurn>;
  incidentIndex: Map<string, string[]>; // theme -> sample coordinates
  totalEdges: number;
}

const LOCATION_PATTERNS: Array<[string, RegExp, string]> = [
  ["Ayodhya", /\bayodhya\b/i, "అయోధ్య నగరం"],
  ["Lanka", /\blanka\b/i, "లంక"],
  ["Kishkindha", /\bkishkindha\b/i, "కిష్కింధ"],
  ["Chitrakuta", /\bchitrakuta\b/i, "చిత్రకూట పర్వతం"],
  ["Dandaka", /\bdandaka\b/i, "దండకారణ్యం"],
  ["Rishyamuka", /\brishyamuka\b/i, "ఋష్యమూక పర్వతం"],
  ["Pampa", /\bpampa\b/i, "పంపా సరోవరం"],
  ["Panchavati", /\bpanchavati\b/i, "పంచవటి"],
  ["Mithila", /\bmithila\b/i, "మిథిలా నగరం"],
  ["Sarayu", /\bsarayu\b/i, "సరయూ నది"],
  ["Ganga", /\bganga|ganges\b/i, "గంగా నది"],
  ["Ocean", /\bocean|sea\b/i, "సముద్రం"],
  ["Forest", /\bforest|woods|hermitage\b/i, "అరణ్య ప్రాంతం"],
];

const THEME_PATTERNS: Array<[string, RegExp, string]> = [
  ["kavya_chanting", /\b(?:chanting|kavya|verses|singing|melodious|assembly|audience)\b/i, "రామాయణ గానం మరియు సభా సన్నివేశం"],
  ["sacrifice_yajna", /\b(?:sacrifice|yajna|ritual|altar|offering|fire)\b/i, "యజ్ఞ యాగాది క్రతువుల సందర్భం"],
  ["coronation_governance", /\b(?:coronation|install|throne|kingdom|ministers|citizens|ruled)\b/i, "రాజ్యపాలన మరియు పట్టాభిషేక సందర్భం"],
  ["exile_departure", /\b(?:exile|banish|fourteen years|departed|boon|boons)\b/i, "వనవాస ప్రయాణం మరియు ఆజ్ఞా పాలన"],
  ["abduction_search", /\b(?:abduct|abducted|search|find|trace|ashoka|ashokavana)\b/i, "సీతాన్వేషణ మరియు సంబంధిత సంఘటన"],
  ["alliance_vali_sugriva", /\b(?:vali|sugriva|alliance|friendship|rishyamuka|monkey)\b/i, "కిష్కింధ మైత్రి మరియు వాలి-సుగ్రీవ వృత్తాంతం"],
  ["battle_combat", /\b(?:battle|fight|fought|arrow|bow|slay|kill|army|rakshasa|combat)\b/i, "యుద్ధ సన్నివేశం మరియు వీరుల పోరాటం"],
  ["lament_emotion", /\b(?:grief|sorrow|weep|wept|lament|tears|distress|fear)\b/i, "భావోద్వేగ మరియు దుఃఖభరిత సన్నివేశం"],
  ["dharma_counsel", /\b(?:dharma|righteous|counsel|advice|duty|truth|promise|vow)\b/i, "ధర్మబోధ మరియు కర్తవ్య నిర్ణయం"],
];

const KANDA_TELUGU_NAMES: Record<number, string> = {
  1: "బాలకాండ",
  2: "అయోధ్యకాండ",
  3: "అరణ్యకాండ",
  4: "కిష్కింధాకాండ",
  5: "సుందరకాండ",
  6: "యుద్ధకాండ",
  7: "ఉత్తరకాండ",
};

const SPEECH_VERB_RX = /\b(spoke|said|replied|asked|addressed|exclaimed|ordered|told|answered|declared|enquired)\b/i;

export function buildRamayanaStoryGraph(records: ShlokaInputRecord[]): RamayanaStoryGraph {
  const sargas = new Map<string, SargaStoryNode>();
  const coordToPrev = new Map<string, string>();
  const coordToNext = new Map<string, string>();
  const coordToDialogue = new Map<string, DialogueTurn>();
  const incidentIndex = new Map<string, string[]>();

  // Group records by Sarga and sort by shloka number
  const bySarga = new Map<string, ShlokaInputRecord[]>();
  for (const r of records) {
    const key = `${r.kanda}.${r.sarga}`;
    const list = bySarga.get(key) || [];
    list.push(r);
    bySarga.set(key, list);
  }

  let totalEdges = 0;

  for (const [sargaKey, sargaRecs] of Array.from(bySarga.entries())) {
    sargaRecs.sort((a, b) => a.shloka - b.shloka);

    const charCounts = new Map<string, number>();
    const locCounts = new Map<string, number>();
    const themeCounts = new Map<string, number>();
    const dialogueTurns: DialogueTurn[] = [];
    let lastActiveSpeaker: string | null = null;

    for (let i = 0; i < sargaRecs.length; i++) {
      const r = sargaRecs[i];
      const en = (r.englishExplanation || "").trim();
      const e1 = runEngine1EnglishSemantic(en);

      for (const c of e1.characters) {
        charCounts.set(c, (charCounts.get(c) || 0) + 1);
      }
      for (const [loc, rx] of LOCATION_PATTERNS) {
        if (rx.test(en)) {
          locCounts.set(loc, (locCounts.get(loc) || 0) + 1);
        }
      }
      for (const [theme, rx] of THEME_PATTERNS) {
        if (rx.test(en)) {
          themeCounts.set(theme, (themeCounts.get(theme) || 0) + 1);
          const arr = incidentIndex.get(theme) || [];
          if (arr.length < 200) {
            arr.push(r.coordinate);
            incidentIndex.set(theme, arr);
          }
        }
      }

      // Sequential continuity links
      if (i > 0) {
        const prev = sargaRecs[i - 1];
        coordToPrev.set(r.coordinate, prev.coordinate);
        coordToNext.set(prev.coordinate, r.coordinate);
        totalEdges++;
      }

      // Dialogue turn extraction
      const speechMatch = en.match(SPEECH_VERB_RX);
      if (speechMatch) {
        const speaker = e1.characters[0] || lastActiveSpeaker || null;
        const listener = e1.characters[1] || null;
        if (e1.characters[0]) lastActiveSpeaker = e1.characters[0];
        const turn: DialogueTurn = {
          coordinate: r.coordinate,
          speaker,
          listener,
          speechVerb: speechMatch[1].toLowerCase(),
        };
        dialogueTurns.push(turn);
        coordToDialogue.set(r.coordinate, turn);
      }
    }

    const dominantCharacters = Array.from(charCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map((x) => x[0]);
    const dominantLocations = Array.from(locCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map((x) => x[0]);
    const dominantThemes = Array.from(themeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map((x) => x[0]);

    const first = sargaRecs[0];
    const kandaTe = KANDA_TELUGU_NAMES[first.kanda] || first.kandaName;
    const teChars = dominantCharacters
      .slice(0, 2)
      .map((c) => CHAR_TO_TELUGU[c])
      .filter(Boolean);
    const themeEntry = THEME_PATTERNS.find(([t]) => t === dominantThemes[0]);
    const locEntry = LOCATION_PATTERNS.find(([l]) => l === dominantLocations[0]);

    const summaryParts: string[] = [];
    if (themeEntry) {
      summaryParts.push(`${kandaTe}లోని ఈ సర్గలో ${themeEntry[2]} కొనసాగుతోంది.`);
    } else if (teChars.length > 0) {
      summaryParts.push(`${kandaTe}లోని ఈ సందర్భంలో ${teChars.join(" మరియు ")} కు సంబంధించిన వృత్తాంతం జరుగుతోంది.`);
    } else if (locEntry) {
      summaryParts.push(`${kandaTe}లోని ఈ ఘట్టంలో ${locEntry[2]} వర్ణించబడింది.`);
    } else {
      summaryParts.push(`${kandaTe}లోని ఈ కథాభాగంలో వరుస సంఘటనలు వివరించబడ్డాయి.`);
    }

    sargas.set(sargaKey, {
      sargaKey,
      kanda: first.kanda,
      kandaName: first.kandaName,
      sarga: first.sarga,
      shlokaCount: sargaRecs.length,
      dominantCharacters,
      dominantLocations,
      dominantThemes,
      dialogueTurns,
      incidentSummaryTe: summaryParts.join(" "),
    });
  }

  return {
    sargas,
    coordToPrev,
    coordToNext,
    coordToDialogue,
    incidentIndex,
    totalEdges,
  };
}

export { LOCATION_PATTERNS, THEME_PATTERNS, KANDA_TELUGU_NAMES };
