"use client";

import React from "react";
import { HANUMAN_STOTRAS_BOOK } from "@/lib/stotras/hanuman-stotras";
import {
  StotraDigitalBookClient,
  type StotraDigitalBookClientProps,
} from "@/components/StotraDigitalBookClient";

type SingleBookProps = Omit<StotraDigitalBookClientProps, "bookId" | "sourceBook">;

export const HanumanStotraBookClient: React.FC<SingleBookProps> = (props) => {
  return (
    <StotraDigitalBookClient
      {...props}
      bookId="hanuman"
      sourceBook={HANUMAN_STOTRAS_BOOK}
    />
  );
};
