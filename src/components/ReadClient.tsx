"use client";

import dynamic from "next/dynamic";

// Reads the reader's settings and last ayah from this device: browser only.
const SurahReader = dynamic(() => import("./SurahReader"), {
  ssr: false,
  loading: () => (
    <div className="space-y-4" aria-label="Loading">
      <div className="h-14 animate-pulse rounded-2xl bg-paper" />
      <div className="h-96 animate-pulse rounded-[28px] bg-paper" />
    </div>
  ),
});

export default function ReadClient({ startKey }: { startKey: string | null }) {
  return <SurahReader startKey={startKey} />;
}
