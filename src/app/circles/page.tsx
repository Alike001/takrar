import SiteNav from "@/components/SiteNav";
import { CirclesHomeClient } from "@/components/CirclesClient";

export const metadata = { title: "Circles · Takrar" };

export default function CirclesPage() {
  return (
    <>
      <SiteNav active="circles" />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-4 sm:pb-10 sm:px-6 sm:pt-6">
        <CirclesHomeClient />
      </main>
    </>
  );
}
