// Event names that get Devanagari accents on the board, matched without
// case or surrounding whitespace; anything else stays Latin-only.
const DEVANAGARI: Record<string, string> = {
  mehndi: "मेहंदी",
  haldi: "हल्दी",
  sangeet: "संगीत",
  wedding: "शादी",
  "wedding ceremony": "शादी",
  reception: "रिसेप्शन",
  cocktail: "कॉकटेल",
};

// "Sangeet" -> "संगीत", "wedding ceremony" -> "शादी", unknown -> null.
export function devanagariFor(eventName: string): string | null {
  return DEVANAGARI[eventName.trim().toLowerCase()] ?? null;
}
