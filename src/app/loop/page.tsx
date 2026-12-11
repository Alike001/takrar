import { Suspense } from "react";
import type { LoopStart } from "@/components/LoopStudio";
import StudioClient from "@/components/StudioClient";
import SiteNav from "@/components/SiteNav";

export const metadata = { title: "Loop studio · Takrar" };

// A shared loop link looks like /loop?v=2:255&w=3-5&r=7
function parseStart(params: Record<string, string | string[] | undefined>): LoopStart {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const v = one("v");
  const r = Number(one("r"));
  const words = one("w")?.split("-").map(Number);
  const valid = !!v && /^\d{1,3}:\d{1,3}$/.test(v);
  return {
    key: valid ? v : "2:255",
    reciter: Number.isInteger(r) && r > 0 ? r : 7,
    words: words && words.length <= 2 && words.every(Number.isInteger) ? words : null,
    kids: one("kids") === "1",
    explicit: valid,
  };
}

async function Studio({ searchParams }: { searchParams: PageProps<"/loop">["searchParams"] }) {
  const start = parseStart(await searchParams);
  return (
    <StudioClient key={`${start.key}-${start.reciter}-${start.words?.join("-") ?? ""}-${start.kids}`} start={start} />
  );
}

export default function LoopPage({ searchParams }: PageProps<"/loop">) {
  return (
    <>
    <SiteNav active="loop" />
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-4 sm:pb-8 sm:px-6 sm:pt-6">
      <h1 className="sr-only">Takrar loop studio</h1>
      <Suspense fallback={<p className="py-20 text-center text-muted">Loading…</p>}>
        <Studio searchParams={searchParams} />
      </Suspense>
    </main>
    </>
  );
}
