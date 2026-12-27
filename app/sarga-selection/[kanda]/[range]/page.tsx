import React from "react";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { SargaSelectionClient } from "@/components/SargaSelectionClient";
import {
  expandVerifiedSargaRange,
  getKandaNumberFromSlug,
} from "@/lib/parayana/sarga-parayana-guide";
import { getSargaDescription } from "@/lib/corpus/sarga-descriptions";

interface PageProps {
  params: {
    kanda: string;
    range: string;
  };
}

export default function SargaSelectionPage({ params }: PageProps) {
  const kandaNumber = getKandaNumberFromSlug(params.kanda);
  if (!kandaNumber) {
    notFound();
  }

  const expanded = expandVerifiedSargaRange(kandaNumber, params.range, true);
  if (!expanded || expanded.links.length <= 1) {
    notFound();
  }

  const startSarga = expanded.links[0].sargaNumber;
  const endSarga = expanded.links[expanded.links.length - 1].sargaNumber;

  const sargas = expanded.links.map((link) => {
    const desc = getSargaDescription(kandaNumber, link.sargaNumber);
    return {
      sargaNumber: link.sargaNumber,
      href: link.href,
      description: desc ?? null,
    };
  });

  return (
    <div className="flex-1 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
        <SargaSelectionClient
          kandaNumber={kandaNumber}
          kandaSlug={params.kanda}
          startSarga={startSarga}
          endSarga={endSarga}
          sargas={sargas}
        />
      </main>
      <Footer />
    </div>
  );
}
