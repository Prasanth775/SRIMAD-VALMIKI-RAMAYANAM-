import React from "react";
import { SargaParayanaGuideClient } from "@/components/SargaParayanaGuideClient";
import { Footer } from "@/components/Footer";

export const metadata = {
  title: "Sarga Parayana Punya Phala | Srimad Valmiki Ramayanam",
  description:
    "Srimad Valmiki Ramayanam Sarga Reference Guide for human-life situations, traditional Parayana episodes, and daily Parayanam practice.",
};

export default function SargaParayanaPunyaPhalaPage() {
  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-[1520px] w-full mx-auto px-2 sm:px-5 py-2">
        <SargaParayanaGuideClient />
      </main>
      <Footer />
    </div>
  );
}
