"use client";

import dynamic from "next/dynamic";
import type { LoopStart } from "./LoopStudio";

// The studio reads saved progress from this device, so it renders in the
// browser only. The skeleton matches its shape to avoid a jump on load.
const LoopStudio = dynamic(() => import("./LoopStudio"), {
  ssr: false,
  loading: () => (
    <div className="space-y-4" aria-label="Loading">
      <div className="h-14 animate-pulse rounded-2xl bg-paper" />
      <div className="h-11 animate-pulse rounded-2xl bg-paper/70" />
      <div className="h-80 animate-pulse rounded-[28px] bg-paper" />
    </div>
  ),
});

export default function StudioClient({ start }: { start: LoopStart }) {
  return <LoopStudio start={start} />;
}
