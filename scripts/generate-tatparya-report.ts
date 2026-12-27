import fs from "node:fs";
import path from "node:path";

function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "shloka-tatparya", "manifest.json"), "utf-8")
  );
  const sargaIndex = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "knowledge-base", "sarga_context_index.json"), "utf-8")
  );

  const report = {
    generatedAt: new Date().toISOString(),
    totalUniqueCoordinates: manifest.totalUniqueCoordinates,
    totalLanguageRecords: manifest.totalUniqueCoordinates * 2,
    english: manifest.en,
    telugu: manifest.te,
    perKanda: manifest.perKanda,
    totalSargas: sargaIndex.totalSargas,
    perSarga: sargaIndex.sargas,
  };

  fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "reports", "tatparya_full_corpus_report.json"),
    JSON.stringify(report, null, 2),
    "utf-8"
  );
  console.log(
    "FULL CORPUS REPORT WRITTEN:",
    JSON.stringify({
      totalUniqueCoordinates: report.totalUniqueCoordinates,
      totalLanguageRecords: report.totalLanguageRecords,
      totalSargas: report.totalSargas,
      english: report.english,
      telugu: report.telugu,
    })
  );
}

main();
