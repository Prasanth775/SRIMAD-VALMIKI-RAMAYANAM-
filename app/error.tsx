"use client";

import { useEffect } from "react";
import { useI18n } from "@/lib/i18n/I18nContext";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    console.error("[Shrimad Ramayana GPT UI Error]", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-xl border border-[#e6d5b8] bg-[#fffaf0] p-6 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-[#5a2d0c] mb-2">
          {t("error.title")}
        </h2>
        <p className="text-sm text-[#6b5344] mb-4">
          {t("error.description")}
        </p>
        <button
          onClick={() => reset()}
          className="px-4 py-2 rounded-lg bg-[#8b3a0e] text-white text-sm font-medium hover:bg-[#6e2d0b] transition-colors"
        >
          {t("error.tryAgain")}
        </button>
      </div>
    </div>
  );
}
