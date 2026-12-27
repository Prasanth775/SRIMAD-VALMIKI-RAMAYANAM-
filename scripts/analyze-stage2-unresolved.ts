import fs from "node:fs";
import path from "node:path";
import { analyzeSandhi } from "../lib/offline-telugu-semantic-engine/sandhi-analyzer";
import { analyzeSamasa } from "../lib/offline-telugu-semantic-engine/samasa-analyzer";

const ROOT = process.cwd();
const QUEUE_PATH = path.join(ROOT, "reports", "stage1-sanskrit-mastery", "stage1_unresolved_queue.json");
const OUT_PATH = path.join(ROOT, "reports", "stage2-sanskrit-deep-understanding", "stage2_unresolved_analysis.json");

const INDECLINABLES = new Set(["तु", "एव", "इति", "वा", "च", "हि", "अपि", "खलु", "वै", "अथ", "ततः", "तदा", "यदा", "यत्र", "तत्र", "सर्वत्र", "पुनः"]);
const PROPER_NAMES = /^(?:राम|लक्ष्मण|सीता|भरत|शत्रुघ्न|दशरथ|रावण|हनुम|सुग्रीव|वालि|विभीषण|वसिष्ठ|विश्वामित्र|भरद्वाज|वाल्मीकि|नारद|कौसल्या|कैकेयी|सुमित्रा|अयोध्या|लङ्का|किष्किन्धा|गङ्गा)/;

function main() {
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const q = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf-8"));
  const top500 = (q.top500 || []) as Array<{ token: string; count: number; sampleCoordinates: string[] }>;

  const counts: Record<string, number> = {
    known_word_unseen_inflection: 0,
    sandhi_tokenization_error: 0,
    compound_segmentation_candidate: 0,
    proper_or_place_name: 0,
    genuinely_unseen_vocabulary: 0,
    ambiguous_or_unsupported: 0,
  };
  const categorized: Array<Record<string, unknown>> = [];

  for (const item of top500) {
    const tok = item.token;
    const sandhi = analyzeSandhi(tok);
    const samasa = analyzeSamasa(tok);
    let category: string;
    if (INDECLINABLES.has(tok) || /(?:स्य|आनाम्|एषु|आसु|एभ्यः|आभ्याम्|अन्ति|अति|अते)$/.test(tok)) {
      category = "known_word_unseen_inflection";
    } else if (sandhi.sandhiType !== "none" || /^[यसव]$/.test(tok) || tok.endsWith("ोऽ")) {
      category = "sandhi_tokenization_error";
    } else if (samasa.isCompound || tok.length >= 10) {
      category = "compound_segmentation_candidate";
    } else if (PROPER_NAMES.test(tok)) {
      category = "proper_or_place_name";
    } else if (tok.length >= 3) {
      category = "genuinely_unseen_vocabulary";
    } else {
      category = "ambiguous_or_unsupported";
    }
    counts[category] = (counts[category] || 0) + 1;
    categorized.push({
      token: tok,
      occurrences: item.count,
      category,
      ending: tok.slice(-Math.min(3, tok.length)),
      sandhiCandidate: sandhi.sandhiType !== "none" ? sandhi.parts : null,
      samasaCandidate: samasa.isCompound ? samasa.components : null,
      sampleCoordinates: item.sampleCoordinates,
    });
  }

  fs.writeFileSync(
    OUT_PATH,
    JSON.stringify({ generatedAt: new Date().toISOString(), analyzedTopN: top500.length, categoryCounts: counts, tokens: categorized }, null, 2),
    "utf-8"
  );
  console.log("Top 500 unresolved breakdown:", counts);
}

main();
