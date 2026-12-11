"use client";

import dynamic from "next/dynamic";

// Circles you belong to are remembered on this device: browser only.
const loading = () => <div className="h-96 animate-pulse rounded-[28px] bg-paper" aria-label="Loading" />;
const CirclesHome = dynamic(() => import("./CirclesHome"), { ssr: false, loading });
const CircleBoard = dynamic(() => import("./CircleBoard"), { ssr: false, loading });

export function CirclesHomeClient() {
  return <CirclesHome />;
}
export function CircleBoardClient({ code, fresh }: { code: string; fresh: boolean }) {
  return <CircleBoard code={code} fresh={fresh} />;
}
