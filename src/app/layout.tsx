import type { Metadata, Viewport } from "next";
import { Amiri_Quran, DM_Sans, Fraunces, Fredoka } from "next/font/google";
import "./globals.css";

const sans = DM_Sans({ variable: "--font-sans", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-display", subsets: ["latin"] });
const kidsFont = Fredoka({ variable: "--font-kids", subsets: ["latin"], weight: ["500", "600", "700"] });
const quran = Amiri_Quran({
  variable: "--font-quran",
  subsets: ["arabic"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Takrar: loop any part of an ayah",
  description:
    "Repeat any part of an ayah until it sticks, and keep track of every page you read, even in your paper mushaf.",
};

export const viewport: Viewport = {
  themeColor: "#0f3d33",
};

// Inside the app, night colours come on after sunset hours (taraweeh, suhoor)
// unless the reader picked day or night. Runs before paint so nothing flashes.
const THEME_SCRIPT = `(function(){try{if(!/^\\/(loop|mushaf|read)/.test(location.pathname))return;var t=localStorage.getItem("takrar:theme")||"auto",h=new Date().getHours();if(t==="night"||(t==="auto"&&(h>=18||h<6)))document.documentElement.dataset.theme="night";if(/^\\/loop/.test(location.pathname)&&(/[?&]kids=1/.test(location.search)||JSON.parse(localStorage.getItem("takrar:prefs")||"{}").kids))document.documentElement.setAttribute("data-kids","")}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable} ${quran.variable} ${kidsFont.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
