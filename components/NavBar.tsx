import { Suspense } from "react";
import Link from "next/link";
import { NAV_LINKS, navLinkClass } from "./nav-shared";
import { NavLinks } from "./NavLinks";

function NavLinksFallback() {
  return (
    <ul className="flex flex-wrap items-center gap-2">
      {NAV_LINKS.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className={navLinkClass(false)}>
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NavBar() {
  return (
    <nav className="px-3 pb-1 pt-4">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3">
        <Link
          href="/"
          className="font-display text-2xl leading-none text-hot-pink no-underline"
        >
          wedding season
        </Link>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
      </div>
    </nav>
  );
}
