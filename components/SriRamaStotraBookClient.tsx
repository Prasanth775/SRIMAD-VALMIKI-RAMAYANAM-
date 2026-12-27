"use client";

import React from "react";
import { SRI_RAMA_STOTRAS_BOOK } from "@/lib/stotras/sri-rama-stotras";
import {
  StotraDigitalBookClient,
  type StotraDigitalBookClientProps,
} from "@/components/StotraDigitalBookClient";

type SingleBookProps = Omit<StotraDigitalBookClientProps, "bookId" | "sourceBook">;

export const SriRamaStotraBookClient: React.FC<SingleBookProps> = (props) => {
  return (
    <StotraDigitalBookClient
      {...props}
      bookId="rama"
      sourceBook={SRI_RAMA_STOTRAS_BOOK}
    />
  );
};
