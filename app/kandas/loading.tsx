import React from "react";

export default function KandasLoading() {
  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-xl bg-[#FAF5E9] dark:bg-[#261B17] border border-[#B89550]/25" />
      <div className="h-4 w-80 max-w-full rounded-lg bg-[#FAF5E9] dark:bg-[#261B17]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-2xl bg-[#FAF5E9]/80 dark:bg-[#1E1613] border border-[#B89550]/25"
          />
        ))}
      </div>
    </main>
  );
}
