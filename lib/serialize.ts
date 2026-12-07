import type { Event, Item, Wedding } from "./generated/prisma/client";
import { formatDate } from "./dates";

export function serializeWedding(
  wedding: Wedding & { _count?: { events: number } },
) {
  const { _count, ...data } = wedding;
  return {
    id: data.id,
    coupleNames: data.coupleNames,
    city: data.city,
    circle: data.circle,
    startDate: formatDate(data.startDate),
    endDate: formatDate(data.endDate),
    notes: data.notes,
    eventCount: _count ? _count.events : undefined,
  };
}

export function serializeEvent(event: Event) {
  return {
    id: event.id,
    weddingId: event.weddingId,
    name: event.name,
    date: formatDate(event.date),
    startTime: event.startTime,
    dressCode: event.dressCode,
  };
}

// serializeEvent plus the look: the linked items as { id, name, category,
// photoFileName }, the OUTFIT first and accessories after it by name.
export function serializeEventWithItems(
  event: Event & { items: Array<{ item: Item }> },
) {
  const links = [...event.items].sort((a, b) => {
    const aIsOutfit = a.item.category === "OUTFIT";
    const bIsOutfit = b.item.category === "OUTFIT";
    if (aIsOutfit !== bIsOutfit) {
      return aIsOutfit ? -1 : 1;
    }
    return a.item.name < b.item.name ? -1 : a.item.name > b.item.name ? 1 : 0;
  });
  return {
    ...serializeEvent(event),
    items: links.map((link) => ({
      id: link.item.id,
      name: link.item.name,
      category: link.item.category,
      photoFileName: link.item.photoFileName,
    })),
  };
}

export function serializeItem(item: Item) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    color: item.color,
    cost: item.cost === null ? null : Number(item.cost.toFixed(2)),
    photoFileName: item.photoFileName,
    notes: item.notes,
  };
}

// serializeItem plus where the item is worn: plannedWears counts the events
// it is linked to and usedAt lists them sorted by date.
export function serializeItemWithUsage(
  item: Item & { events: Array<{ event: Event & { wedding: Wedding } }> },
) {
  const usedAt = sortEventsByDateTime(
    item.events.map((link) => link.event),
  ).map((event) => ({
    eventId: event.id,
    eventName: event.name,
    date: formatDate(event.date),
    weddingId: event.weddingId,
    coupleNames: event.wedding.coupleNames,
    circle: event.wedding.circle,
  }));
  return {
    ...serializeItem(item),
    usedAt,
    plannedWears: item.events.length,
  };
}

// Stats entry: the fields the stats page needs plus plannedWears, the number
// of events the item is linked to (counted with one grouped query on
// EventItem, not from item.events). The cost per wear route adds its
// costPerWear field on top.
export function serializeStatItem(item: Item, plannedWears: number) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    color: item.color,
    cost: item.cost === null ? null : Number(item.cost.toFixed(2)),
    photoFileName: item.photoFileName,
    plannedWears,
  };
}

// Sort by date, then startTime with missing startTime last, then id as the
// deterministic tie-break.
export function sortEventsByDateTime<
  T extends { date: Date; startTime: string | null; id: string },
>(events: T[]): T[] {
  return [...events].sort((a, b) => {
    if (a.date.getTime() !== b.date.getTime()) {
      return a.date.getTime() - b.date.getTime();
    }
    if (a.startTime && b.startTime) {
      if (a.startTime !== b.startTime) {
        return a.startTime < b.startTime ? -1 : 1;
      }
    } else if (a.startTime !== b.startTime) {
      return a.startTime ? -1 : 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
