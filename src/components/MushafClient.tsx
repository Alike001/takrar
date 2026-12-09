"use client";

import dynamic from "next/dynamic";

// Reads the log saved on this device, so it renders in the browser only.
const MushafLog = dynamic(() => import("./MushafLog"), {
  ssr: false,
  loading: () => (
    <div className="space-y-4" aria-label="Loading">
      <div className="h-11 animate-pulse rounded-2xl bg-paper/70" />
      <div className="h-72 animate-pulse rounded-[28px] bg-night/80" />
      <div className="h-80 animate-pulse rounded-[28px] bg-paper" />
    </div>
  ),
});

export default function MushafClient() {
  return <MushafLog />;
}
