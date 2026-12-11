import { Suspense } from "react";
import SiteNav from "@/components/SiteNav";
import ReadClient from "@/components/ReadClient";

export const metadata = { title: "Read · Takrar" };

async function Reader({ searchParams }: { searchParams: PageProps<"/read">["searchParams"] }) {
  const p = await searchParams;
  const v = typeof p.v === "string" && /^\d{1,3}:\d{1,3}$/.test(p.v) ? p.v : typeof p.s === "string" && /^\d{1,3}$/.test(p.s) ? `${p.s}:1` : null;
  return <ReadClient key={v ?? "last"} startKey={v} />;
}

// A whole surah to read and listen to, the page following the reciter.
export default function ReadPage({ searchParams }: PageProps<"/read">) {
  return (
    <>
      <SiteNav active="read" />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-4 sm:pb-8 sm:px-6 sm:pt-6">
        <h1 className="sr-only">Read a surah with Takrar</h1>
        <Suspense fallback={<p className="py-20 text-center text-muted">Loading…</p>}>
          <Reader searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
