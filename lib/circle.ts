// Trim, collapse internal whitespace and lowercase, so "College Friends "
// matches "college friends" when checking for outfit repeats.
export function normalizeCircle(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}
