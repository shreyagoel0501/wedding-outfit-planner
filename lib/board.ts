// Shared building blocks of the board style: the serialized types the
// pages fetch, plus the small helpers the pin and wedding-board cards
// need. No React here, so both client components and pages can import it.

export type ClosetItemUsedAt = {
  eventId: string;
  eventName: string;
  weddingId: string;
  coupleNames: string;
  circle: string;
  date: string;
};

export type ClosetItem = {
  id: string;
  name: string;
  category: string;
  color: string | null;
  photoFileName: string | null;
  notes: string | null;
  usedAt: ClosetItemUsedAt[];
  plannedWears: number;
};

export type WeddingSummary = {
  id: string;
  coupleNames: string;
  city: string;
  circle: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  eventCount?: number;
};

// "Priya & Arjun" -> "Priya", "Meera and Rohan" -> "Meera"; with no
// separator, the full couple names are used.
export function firstOfCouple(coupleNames: string): string {
  const separator = / (?:&|and) /i.exec(coupleNames);
  const first =
    separator === null ? coupleNames : coupleNames.slice(0, separator.index);
  return first.trim();
}

// "#priyas-wedding-ceremony" for a worn-at entry.
export function wornHashtag(entry: ClosetItemUsedAt): string {
  return `#${firstOfCouple(entry.coupleNames).toLowerCase()}s-${entry.eventName
    .toLowerCase()
    .replace(/\s+/g, "-")}`;
}

export function wearStatus(plannedWears: number): string {
  if (plannedWears === 0) return "Fresh, never worn";
  if (plannedWears === 1) return "Worn once";
  return `Worn ${plannedWears} times`;
}

export const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// "January 2027" from "YYYY-MM-DD".
export function monthYear(iso: string): string {
  const parts = iso.split("-").map(Number);
  const monthName = MONTHS_FULL[parts[1] - 1];
  return monthName !== undefined && parts[0] !== undefined
    ? `${monthName} ${parts[0]}`
    : iso;
}

// The line under a wedding board card's couple names: event names, then
// the wedding's start month; without events, a friendly placeholder.
export function weddingEventLine(eventNames: string[], startDate: string): string {
  if (eventNames.length === 0) return "No functions planned";
  return `${eventNames.join(", ")} · ${monthYear(startDate)}`;
}

// The wedding board collage: the first three distinct photo file names
// across the wedding's event looks, in event order.
export function boardPhotos(
  events: Array<{ items: Array<{ photoFileName: string | null }> }>,
): string[] {
  const seen = new Set<string>();
  const photos: string[] = [];
  for (const event of events) {
    for (const item of event.items) {
      if (item.photoFileName === null || seen.has(item.photoFileName)) continue;
      seen.add(item.photoFileName);
      photos.push(item.photoFileName);
      if (photos.length === 3) return photos;
    }
  }
  return photos;
}

// Decorative silk tiles fill photo gaps in this fixed rotation.
export const FILLER_CATEGORIES = ["JEWELRY", "SHOES", "BAG"] as const;
