import { Suspense } from "react";
import SiteNav from "@/components/SiteNav";
import { CircleBoardClient } from "@/components/CirclesClient";

export const metadata = { title: "Circle · Takrar" };

async function Board({ params, searchParams }: PageProps<"/c/[code]">) {
  const { code } = await params;
  const sp = await searchParams;
  return <CircleBoardClient code={code.toUpperCase()} fresh={sp.new === "1"} />;
}

// A circle's page, opened from an invite link: /c/ABC123
export default function CirclePage(props: PageProps<"/c/[code]">) {
  return (
    <>
      <SiteNav active="circles" />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-4 sm:pb-10 sm:px-6 sm:pt-6">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[28px] bg-paper" />}>
          <Board {...props} />
        </Suspense>
      </main>
    </>
  );
}
