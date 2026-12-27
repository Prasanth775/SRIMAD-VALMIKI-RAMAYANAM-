import React from "react";
import { DailyInspirationClient } from "@/components/DailyInspirationClient";
import { Footer } from "@/components/Footer";

export const metadata = {
  title: "Ramayana Nitya Prerana (Daily Inspiration) | Srimad Valmiki Ramayanam GPT",
  description:
    "Daily Sanskrit Shloka, transliteration, word-by-word breakdown, translation, dharma explanation, and practical application.",
};

export default function DailyInspirationPage() {
  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-10">
        <DailyInspirationClient />
      </main>
      <Footer />
    </div>
  );
}
