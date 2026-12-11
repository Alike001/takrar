import MushafClient from "@/components/MushafClient";
import SiteNav from "@/components/SiteNav";

export const metadata = { title: "Mushaf log · Takrar" };

export default function MushafPage() {
  return (
    <>
      <SiteNav active="mushaf" />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-4 sm:pb-8 sm:px-6 sm:pt-6">
        <h1 className="sr-only">Paper mushaf log</h1>
        <MushafClient />
      </main>
    </>
  );
}
