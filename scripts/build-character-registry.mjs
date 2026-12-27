import fs from "fs";
import path from "path";

const KANDA_NAMES = {
  1: "Bala Kanda",
  2: "Ayodhya Kanda",
  3: "Aranya Kanda",
  4: "Kishkindha Kanda",
  5: "Sundara Kanda",
  6: "Yuddha Kanda",
  7: "Uttara Kanda",
};

// Non-character proper nouns (places, rivers, mountains, rituals, weapons, generic titles, tribes, concepts)
const NON_CHARACTER_STOPWORDS = new Set([
  "The", "Then", "Always", "Today", "Now", "Having", "Following", "Asking", "Urging",
  "Seeing", "Reminding", "Circumambulating", "Visiting", "Overjoyed", "His", "Her",
  "Their", "This", "That", "When", "While", "After", "Before", "During", "Because",
  "King", "Queen", "Prince", "Princess", "Sage", "Rishi", "Maharshi", "Brahmarshi",
  "Lord", "Mother", "Father", "Brother", "Sister", "Son", "Daughter", "Wife",
  "Husband", "Grandfather", "Regent", "Brahmin", "Brahmins", "Kshatriyas", "Shudra",
  "Rakshasa", "Rakshasas", "Vanara", "Vanaras", "Deva", "Devas", "Asura", "Asuras",
  "Gandharva", "Gandharvas", "Yaksha", "Yakshas", "Naga", "Nagas", "Apsara", "Apsaras",
  "Danavas", "Daityas", "Charanas", "Siddhas", "Bhutas", "Kimpurushas", "Kimpurushis",
  "Valakhilyas", "Kinkaras", "Ikshvakus", "Prajapatis", "Kambhojas", "Mlecchas",
  "Paplavas", "Sakas", "Yavanas", "Nivatakavachas", "Yakshas",
  // Places, kingdoms, forests, mountains, rivers, lakes, gardens
  "Ayodhya", "Lanka", "Mithila", "Kishkindha", "Dandaka", "Dandakaranya", "Chitrakuta",
  "Panchavati", "Janasthana", "Kosala", "Videha", "Kekaya", "Anga", "Mathura",
  "Sankasya", "Sringaberapura", "Rajagriha", "Girivraja", "Nandigrama", "Prayaga",
  "Pratishthana", "Naimisha", "Mahishmati", "Vishala", "Siddhashrama", "Madhuvanam",
  "Ashoka", "Chaitraratha", "Nandana", "Bhogavati", "Rasatala", "Gokarna", "Vatsa",
  "Malada", "Karusha", "Vidarbha", "Malla", "Karupatha", "Ujjihana", "Pampa",
  "Ganga", "Sarayu", "Godavari", "Yamuna", "Narmada", "Sona", "Tamasa", "Mandakini",
  "Vedasruti", "Hladini", "Satadru", "Kausiki", "Malyavati", "Bhagirathi", "Tripathaga",
  "Mount", "Mounts", "Himalayas", "Himalayan", "Himavan", "Himavat", "Vindhya",
  "Mahendra", "Kailasa", "Mandara", "Meru", "Trikuta", "Suvela", "Rishyamuka",
  "Gandhamadana", "Prasravana", "Malaya", "Lamba", "Shaivala", "Lake", "Manasa",
  // Objects, weapons, rituals, texts, concepts, seasons
  "Pushpaka", "Brahmastra", "Brahmadanda", "Agneya", "Chudamani", "Sanjivani",
  "Ashwamedha", "Rajasuya", "Putrakameshti", "Putreshti", "Vajapeya", "Agnihotra",
  "Veda", "Vedas", "Vedic", "Atharva", "Sama", "Ramayana", "Uttarakanda", "Puranic",
  "Kanda", "Sarga", "Shloka", "Sloka", "Verse", "Chapter",
  "Treta", "Kala", "Time", "Death", "Supreme", "Determination", "Brahmanicide",
  "Abhijit", "Pushya", "Chaitra", "Lingam", "Kamadhenu", "Sabala", "Swastika",
  "Bala", "Atibala", "Ushirabija", "Shlesmataka", "Vastu", "Gau", "Sri", "Hri",
  "Sun", "Moon", "Wind", "Ocean", "Earth", "Goddess", "Ananta",
]);

// Canonical alias normalization map (lowercase variant -> Canonical Name)
const VARIANT_TO_CANONICAL = {
  "dasaratha": "Dasharatha",
  "dasharatha": "Dasharatha",
  "viswamitra": "Vishwamitra",
  "vishwamitra": "Vishwamitra",
  "kaushika": "Vishwamitra",
  "vasishta": "Vasishtha",
  "vasistha": "Vasishtha",
  "vasishtha": "Vasishtha",
  "rsyasringa": "Rishyashringa",
  "rishyashringa": "Rishyashringa",
  "surpanakha": "Shurpanakha",
  "shurpanakha": "Shurpanakha",
  "dusana": "Dushana",
  "dooshana": "Dushana",
  "dushana": "Dushana",
  "prahastha": "Prahasta",
  "prahasta": "Prahasta",
  "vibhisana": "Vibhishana",
  "vibhishana": "Vibhishana",
  "dvivida": "Dvivida",
  "dwivida": "Dvivida",
  "satrughna": "Shatrughna",
  "shatrughna": "Shatrughna",
  "srutakirti": "Shrutakirti",
  "shrutakirti": "Shrutakirti",
  "nila": "Nila",
  "neela": "Nila",
  "sabari": "Shabari",
  "shabari": "Shabari",
  "sarabhanga": "Sharabhanga",
  "sharabhanga": "Sharabhanga",
  "svayamprabha": "Swayamprabha",
  "swayamprabha": "Swayamprabha",
  "karttikeya": "Kartikeya",
  "kartikeya": "Kartikeya",
  "suka": "Shuka",
  "shuka": "Shuka",
  "satavali": "Satabali",
  "satabali": "Satabali",
  "kusa": "Kusha",
  "kusha": "Kusha",
  "satananda": "Shatananda",
  "shatananda": "Shatananda",
  "vishrava": "Vishravas",
  "vishravas": "Vishravas",
  "vaishravana": "Kubera",
  "kubera": "Kubera",
  "meghanada": "Indrajit",
  "indrajit": "Indrajit",
  "dashagriva": "Ravana",
  "ravana": "Ravana",
  "vaidehi": "Sita",
  "mythili": "Sita",
  "janaki": "Sita",
  "sita": "Sita",
  "kakutstha": "Rama",
  "raghava": "Rama",
  "rama": "Rama",
  "siva": "Shiva",
  "shiva": "Shiva",
  "maheshvara": "Shiva",
  "hara": "Shiva",
  "rudra": "Shiva",
  "narayana": "Vishnu",
  "hari": "Vishnu",
  "madhava": "Vishnu",
  "vishnu": "Vishnu",
  "visvakarma": "Vishwakarma",
  "vishwakarma": "Vishwakarma",
  "yuddhajit": "Yudhajit",
  "yudhajit": "Yudhajit",
  "swetha": "Shveta",
  "shveta": "Shveta",
  "raskshasi": "Trijata",
  "rasmiketu": "Rashmiketu",
  "rashmiketu": "Rashmiketu",
  "keshini": "Kesini",
  "kesini": "Kesini",
  "oormila": "Urmila",
  "urmila": "Urmila",
};

function toCanonical(token) {
  const lower = token.toLowerCase();
  return VARIANT_TO_CANONICAL[lower] || token;
}

const sargasPath = path.join(process.cwd(), "data", "sargas", "sarga-descriptions.json");
const sargas = JSON.parse(fs.readFileSync(sargasPath, "utf8"));

const meaningsDir = path.join(process.cwd(), "data", "shloka-meanings");
const meaningFiles = fs.readdirSync(meaningsDir).filter((f) => f.endsWith(".json")).sort();
const sargaFirstVerse = new Map();

for (const file of meaningFiles) {
  const d = JSON.parse(fs.readFileSync(path.join(meaningsDir, file), "utf8"));
  for (const rec of Object.values(d.records || {})) {
    const key = `${rec.kanda}.${rec.sarga}`;
    const en = rec.completeMeaningEn || rec.contextualMeaningEn || "";
    if (!sargaFirstVerse.has(key)) {
      sargaFirstVerse.set(key, []);
    }
    if (
      en.length >= 25 &&
      !/[\u0900-\u097F]/.test(en) &&
      rec.originalSanskrit &&
      !/^Sarga\s+\d+\.\d+\s+context:/i.test(en)
    ) {
      sargaFirstVerse.get(key).push({
        coordinate: rec.coordinate,
        sanskrit: rec.originalSanskrit,
        en,
        te: rec.completeMeaningTe && !/^సర్గ\s+\d+\.\d+\s+సందర్భం:/i.test(rec.completeMeaningTe)
          ? rec.completeMeaningTe
          : (rec.contextualMeaningTe || ""),
      });
    }
  }
}

const registry = new Map();

// Pass 1: Collect all valid character tokens from sarga-descriptions.json
for (const [key, entry] of Object.entries(sargas)) {
  const desc = entry.description || "";
  if (!desc) continue;

  const foundInSarga = new Set();
  const rx = /(?:^|[^A-Za-z])([A-Z][a-z]{2,22})\b/g;
  let m;
  while ((m = rx.exec(desc)) !== null) {
    const token = m[1];
    if (NON_CHARACTER_STOPWORDS.has(token)) continue;
    // Skip sentence-initial common English words if they appear at start of sentence
    const idx = m.index + (m[0].length - token.length);
    const isSentenceStart = idx === 0 || /[.!?]\s+$/.test(desc.slice(0, idx));
    const canonical = toCanonical(token);
    if (isSentenceStart && !VARIANT_TO_CANONICAL[token.toLowerCase()] && !registry.has(canonical)) {
      // Only include sentence-start tokens if they also appear mid-sentence somewhere or are known variants
      continue;
    }
    foundInSarga.add({ token, canonical });
  }

  for (const { token, canonical } of foundInSarga) {
    if (!registry.has(canonical)) {
      registry.set(canonical, {
        id: `REG_${canonical.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`,
        name: canonical,
        aliases: new Set(),
        kandas: new Set(),
        sargas: [],
        evidenceSentences: [],
        mentionCount: 0,
      });
    }
    const charObj = registry.get(canonical);
    if (token !== canonical) charObj.aliases.add(token);
    charObj.kandas.add(entry.kandaNumber);
    charObj.mentionCount++;

    if (charObj.sargas.length < 15) {
      charObj.sargas.push({
        kandaNumber: entry.kandaNumber,
        kandaName: KANDA_NAMES[entry.kandaNumber],
        sargaNumber: entry.sargaNumber,
        key,
      });
    }

    // Extract sentences mentioning this token
    const sentences = desc.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      if (new RegExp(`\\b${token}\\b`).test(s) && charObj.evidenceSentences.length < 4) {
        if (!charObj.evidenceSentences.includes(s)) {
          charObj.evidenceSentences.push(s);
        }
      }
    }
  }
}

// Convert to final array sorted by mentionCount desc
const characters = [];
for (const c of registry.values()) {
  const kandasAppearing = [...c.kandas].sort((a, b) => a - b).map((n) => KANDA_NAMES[n]);
  const primarySarga = c.sargas[0];
  const primarySource = primarySarga
    ? `Valmiki Ramayana, ${primarySarga.kandaName} Sarga ${primarySarga.sargaNumber}`
    : "Valmiki Ramayana";

  // Find a matching shloka from shloka-meanings in the character's primary sarga
  let matchedVerse = null;
  if (primarySarga) {
    const verses = sargaFirstVerse.get(primarySarga.key) || [];
    const nameRx = new RegExp(`\\b(${[c.name, ...c.aliases].join("|")})\\b`, "i");
    matchedVerse = verses.find((v) => nameRx.test(v.en)) || verses[0] || null;
  }

  const summary =
    c.evidenceSentences.length > 0
      ? c.evidenceSentences.slice(0, 2).join(" ")
      : `${c.name} appears in ${kandasAppearing.join(", ")} of Srimad Valmiki Ramayana.`;

  characters.push({
    id: c.id,
    name: c.name,
    aliases: [...c.aliases].sort(),
    kandasAppearing,
    sargaRefs: c.sargas.slice(0, 6).map((s) => `${s.kandaName} Sarga ${s.sargaNumber}`),
    primarySource,
    verseRef: matchedVerse ? matchedVerse.coordinate : undefined,
    sanskritVerse: matchedVerse ? matchedVerse.sanskrit : undefined,
    englishTranslation: matchedVerse ? matchedVerse.en : undefined,
    teluguTranslation: matchedVerse && matchedVerse.te ? matchedVerse.te : undefined,
    summary,
    mentionCount: c.mentionCount,
    evidenceLevel: c.evidenceSentences.length >= 2 ? "rich" : c.evidenceSentences.length === 1 ? "moderate" : "minimal",
  });
}

characters.sort((a, b) => b.mentionCount - a.mentionCount || a.name.localeCompare(b.name));

const outDir = path.join(process.cwd(), "data", "knowledge");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "valmiki-character-registry.json");
fs.writeFileSync(
  outPath,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      source: "Srimad Valmiki Ramayana (7 Kandas, 648 Sargas)",
      totalCharacters: characters.length,
      characters,
    },
    null,
    2
  ),
  "utf8"
);

console.log("Generated registry:", outPath);
console.log("Total characters discovered:", characters.length);
console.log("Rich evidence:", characters.filter((c) => c.evidenceLevel === "rich").length);
console.log("Moderate evidence:", characters.filter((c) => c.evidenceLevel === "moderate").length);
console.log("With aliases:", characters.filter((c) => c.aliases.length > 0).length);
console.log("Sample Sumantra:", JSON.stringify(characters.find((c) => c.name === "Sumantra"), null, 2));
