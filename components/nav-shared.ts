export const NAV_LINKS = [
  { href: "/", label: "Home", hint: "[1]" },
  { href: "/weddings", label: "Weddings", hint: "[2]" },
  { href: "/closet", label: "Closet", hint: "[3]" },
  { href: "/stats", label: "Stats", hint: "[4]" },
] as const;

export function navLinkClass(active: boolean): string {
  const base =
    "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-[15px] leading-none no-underline";
  return active
    ? `${base} bg-panel text-ink shadow-[inset_0_-2px_0_var(--color-gold),0_1px_4px_rgba(110,60,30,0.12)]`
    : `${base} text-soft hover:bg-panel`;
}
