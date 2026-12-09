"use client";

import { ItemTradingCard } from "./ItemTradingCard";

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
  cost: number | null;
  photoFileName: string | null;
  notes: string | null;
  usedAt: ClosetItemUsedAt[];
  plannedWears: number;
};

type ItemCardProps = {
  item: ClosetItem;
  selected: boolean;
  onSelect: () => void;
};

export function ItemCard({ item, selected, onSelect }: ItemCardProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Show ${item.name} in the browse view`}
        className={`h-full w-full cursor-pointer rounded-[14px] outline-none transition-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac ${
          selected
            ? "outline outline-[3px] outline-offset-2 outline-hot-pink"
            : ""
        }`}
      >
        <ItemTradingCard
          size="small"
          name={item.name}
          category={item.category}
          photoFileName={item.photoFileName}
          usedAt={item.usedAt}
        />
      </button>
    </li>
  );
}
