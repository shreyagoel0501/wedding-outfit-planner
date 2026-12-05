export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/weddings", label: "Weddings" },
  { href: "/closet", label: "Closet" },
  { href: "/stats", label: "Stats" },
] as const;

export function navLinkClass(active: boolean): string {
  const base =
    "inline-flex items-center rounded-full border-2 border-plum px-3 py-1 font-display text-sm leading-none shadow-[3px_3px_0_0_var(--color-plum)]";
  return active
    ? `${base} bg-hot-pink-deep text-white`
    : `${base} bg-lilac text-plum hover:bg-soft-pink`;
}
