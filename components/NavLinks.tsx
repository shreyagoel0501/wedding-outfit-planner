"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { NAV_LINKS, navLinkClass } from "./nav-shared";
import { anyDialogOpen } from "./DialogModal";

const KEY_HINT_CLASS = "font-pixel text-base leading-none text-ink/40";

export function NavLinks() {
  const pathname = usePathname();
  const router = useRouter();

  // Number keys 1-4 jump to the matching page, but never while typing in
  // an input, textarea or select, and never while a dialog is open.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement) {
        const tag = event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      }
      if (anyDialogOpen()) return;
      const index = ["1", "2", "3", "4"].indexOf(event.key);
      if (index === -1) return;
      const link = NAV_LINKS[index];
      if (link) router.push(link.href);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  return (
    <ul className="flex flex-wrap items-center gap-1">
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
              <span aria-hidden="true" className={KEY_HINT_CLASS}>
                {link.hint}
              </span>
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
