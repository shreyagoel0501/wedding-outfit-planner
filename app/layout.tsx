import type { Metadata } from "next";
import {
  Rozha_One,
  Space_Grotesk,
  Tiro_Devanagari_Hindi,
  VT323,
} from "next/font/google";
import { NavBar } from "@/components/NavBar";
import "./globals.css";

const rozha = Rozha_One({
  variable: "--font-rozha",
  weight: "400",
  subsets: ["latin"],
});

const tiro = Tiro_Devanagari_Hindi({
  variable: "--font-tiro",
  subsets: ["latin", "devanagari"],
  weight: "400",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const vt323 = VT323({
  variable: "--font-vt323",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Wedding Season Outfit Planner",
  description: "Plan wedding event looks from your personal closet",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${rozha.variable} ${tiro.variable} ${spaceGrotesk.variable} ${vt323.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-full flex-col">
        <svg aria-hidden="true" className="jaali-bg">
          <defs>
            <pattern
              id="jaali-lattice"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M24 4 L30 18 L44 24 L30 30 L24 44 L18 30 L4 24 L18 18Z M0 0 L4 24 M48 0 L44 24 M0 48 L4 24 M48 48 L44 24 M0 0 L24 4 L48 0 M0 48 L24 44 L48 48"
                fill="none"
                stroke="#B8913A"
                strokeWidth="1"
              />
              <circle
                cx="24"
                cy="24"
                r="3"
                fill="none"
                stroke="#B8913A"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#jaali-lattice)" />
        </svg>
        <header className="relative">
          <NavBar />
        </header>
        <main className="relative mx-auto w-full max-w-6xl flex-1 px-3 py-4">
          {children}
        </main>
      </body>
    </html>
  );
}
