import type { Metadata } from "next";
import { Silkscreen, VT323 } from "next/font/google";
import { NavBar } from "@/components/NavBar";
import { SparkleIcon } from "@/components/icons";
import "./globals.css";

const vt323 = VT323({
  variable: "--font-vt323",
  subsets: ["latin"],
  weight: "400",
});

const silkscreen = Silkscreen({
  variable: "--font-silkscreen",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Wedding Season Outfit Planner",
  description: "Plan wedding event looks from your personal closet",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${vt323.variable} ${silkscreen.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-full flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <SparkleIcon className="absolute left-[7%] top-[16%] h-5 w-5 text-white" />
          <SparkleIcon className="absolute left-[16%] top-[55%] h-4 w-4 text-lilac" />
          <SparkleIcon className="absolute left-[30%] top-[6%] h-4 w-4 text-lilac" />
          <SparkleIcon className="absolute left-[45%] top-[90%] h-5 w-5 text-white" />
          <SparkleIcon className="absolute left-[85%] top-[78%] h-4 w-4 text-white" />
          <SparkleIcon className="absolute left-[91%] top-[28%] h-5 w-5 text-lilac" />
        </div>
        <header className="relative">
          <NavBar />
        </header>
        <main className="relative mx-auto w-full max-w-3xl flex-1 px-3 py-4">
          {children}
        </main>
      </body>
    </html>
  );
}
