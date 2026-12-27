import type { Metadata } from "next";
import { SriRamaStotraBookClient } from "@/components/SriRamaStotraBookClient";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Sri Rama Stotras | Srimad Valmiki Ramayanam",
  description:
    "Interactive Digital Book of 9 sacred Sri Rama Stotras in Telugu script, including Sri Rama Raksha Stotram, Sahasranama, Bhujangaprayata, and Rama Hridayam.",
};

export default function SriRamaStotrasPage() {
  return (
    <div className="flex-1 flex flex-col">
      <SriRamaStotraBookClient />
      <Footer />
    </div>
  );
}
