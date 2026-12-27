import type { Metadata } from "next";
import { HanumanStotraBookClient } from "@/components/HanumanStotraBookClient";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Hanuman Stotras | Srimad Valmiki Ramayanam",
  description:
    "Interactive Digital Book of 9 sacred Hanuman Stotras in Telugu script, including Hanuman Chalisa, Panchamukha Hanumat Kavacham, Sahasranama, and Badabanala Stotram.",
};

export default function HanumanStotrasPage() {
  return (
    <div className="flex-1 flex flex-col">
      <HanumanStotraBookClient />
      <Footer />
    </div>
  );
}
