import type { Metadata, Viewport } from "next";
import { Amiri_Quran, DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

const sans = DM_Sans({ variable: "--font-sans", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-display", subsets: ["latin"] });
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} ${quran.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
