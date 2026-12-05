"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_LINKS, navLinkClass } from "./nav-shared";

export function NavLinks() {
  const pathname = usePathname();
  return (
    <ul className="flex flex-wrap items-center gap-2">
      {NAV_LINKS.map((link) => {
        const active =
          link.href === "/"
            ? pathname === "/"
            : pathname.startsWith(link.href);
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={navLinkClass(active)}
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
