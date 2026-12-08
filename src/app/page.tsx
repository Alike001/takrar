import { Suspense } from "react";
import LoopStudio, { type LoopStart } from "@/components/LoopStudio";

// A shared loop link looks like /?v=2:255&w=3-5&r=7
function parseStart(params: Record<string, string | string[] | undefined>): LoopStart {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const v = one("v");
  const r = Number(one("r"));
  const words = one("w")?.split("-").map(Number);
  return {
    key: v && /^\d{1,3}:\d{1,3}$/.test(v) ? v : "2:255",
    reciter: Number.isInteger(r) && r > 0 ? r : 7,
    words: words && words.length <= 2 && words.every(Number.isInteger) ? words : null,
  };
}

async function Studio({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const start = parseStart(await searchParams);
  return (
    <LoopStudio key={`${start.key}-${start.reciter}-${start.words?.join("-") ?? ""}`} start={start} />
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-8 sm:px-6">
      <header className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-green">
            Takrar <span className="quran align-middle text-3xl text-gold">تكرار</span>
          </h1>
          <p className="mt-1 text-muted">Loop any part of an ayah until it sticks.</p>
        </div>
      </header>
      <Suspense fallback={<p className="py-20 text-center text-muted">Loading…</p>}>
        <Studio searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
