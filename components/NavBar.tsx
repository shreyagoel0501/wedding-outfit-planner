import { Suspense } from "react";
import Link from "next/link";
import { LookMeter } from "./LookMeter";
import { NAV_LINKS, navLinkClass } from "./nav-shared";
import { NavLinks } from "./NavLinks";

function NavLinksFallback() {
  return (
    <ul className="flex flex-wrap items-center gap-1">
      {NAV_LINKS.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className={navLinkClass(false)}>
            <span
              aria-hidden="true"
              className="font-pixel text-base leading-none text-ink/40"
            >
              {link.hint}
            </span>
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// The thin pietra dura inlay strip under the HUD rule.
function InlayStrip() {
  return (
    <svg
      aria-hidden="true"
      className="mt-1.5 block h-[22px] w-full"
      preserveAspectRatio="none"
    >
      <rect width="100%" height="22" fill="url(#inlay-strip)" />
      <defs>
        <pattern
          id="inlay-strip"
          width="48"
          height="22"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 11 C8 3 16 3 24 11 C32 19 40 19 48 11"
            fill="none"
            stroke="#C9A04A"
            strokeWidth="1"
          />
          <g transform="translate(24 11)">
            <circle r="2.2" fill="#C9A04A" />
            <path
              d="M0 -3 C2 -5 2 -8 0 -9 C-2 -8 -2 -5 0 -3Z M0 3 C2 5 2 8 0 9 C-2 8 -2 5 0 3Z M-3 0 C-5 -2 -8 -2 -9 0 C-8 2 -5 2 -3 0Z M3 0 C5 -2 8 -2 9 0 C8 2 5 2 3 0Z"
              fill="#B0244F"
            />
          </g>
          <path
            d="M8 7 C10 4 13 4 14 6 C12 8 10 8 8 7Z M40 15 C38 18 35 18 34 16 C36 14 38 14 40 15Z"
            fill="#1E7A5F"
          />
          <circle cx="0" cy="11" r="1.6" fill="#2F4E9E" />
          <circle cx="48" cy="11" r="1.6" fill="#2F4E9E" />
        </pattern>
      </defs>
    </svg>
  );
}

export function NavBar() {
  return (
    <nav className="px-3 pt-4">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-[3px] border-double border-gold pb-3.5 pt-1">
          <Link
            href="/"
            className="flex items-baseline gap-2.5 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
          >
            <span className="font-display text-3xl leading-none text-ink">
              wedding season
            </span>
            <span
              lang="hi"
              className="font-dev text-lg leading-none text-gold-text"
            >
              शादी सीज़न
            </span>
          </Link>
          <Suspense fallback={<NavLinksFallback />}>
            <NavLinks />
          </Suspense>
          <Suspense fallback={null}>
            <LookMeter />
          </Suspense>
        </div>
        <InlayStrip />
      </div>
    </nav>
  );
}
