"use client";

import Link from "next/link";
import { CategoryBadge } from "./CategoryBadge";
import { PixelButton, pixelButtonClass } from "./PixelButton";
import { prettyDate, prettyTime } from "@/lib/dates";

export type LookItem = {
  id: string;
  name: string;
  category: string;
  photoFileName: string | null;
};

export type EventSummary = {
  id: string;
  weddingId: string;
  name: string;
  date: string;
  startTime: string | null;
  dressCode: string | null;
  items?: LookItem[];
};

type EventCardProps = {
  event: EventSummary;
  onEdit: () => void;
  onDelete: () => void;
};

export function EventCard({ event, onEdit, onDelete }: EventCardProps) {
  const items = event.items ?? [];
  const outfit = items.find((item) => item.category === "OUTFIT");
  const accessories = items.filter((item) => item.category !== "OUTFIT");
  return (
    <li className="rounded-xl border border-line bg-panel px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="font-display text-lg leading-snug text-ink">
            {event.name}
          </p>
          <p className="text-sm text-soft">
            {prettyDate(event.date)}
            {event.startTime ? ` — ${prettyTime(event.startTime)}` : ""}
          </p>
          {event.dressCode !== null && (
            <p className="text-sm text-ink">Dress code: {event.dressCode}</p>
          )}
          <div className="mt-2">
            {outfit ? (
              <p className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-medium">{outfit.name}</span>
                <CategoryBadge category={outfit.category} />
              </p>
            ) : (
              <p className="text-sm text-soft">No outfit yet</p>
            )}
            {accessories.length > 0 && (
              <p className="mt-1.5 flex flex-wrap gap-1.5">
                {accessories.map((item) => (
                  <CategoryBadge
                    key={item.id}
                    category={item.category}
                    label={item.name}
                    small
                  />
                ))}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/weddings/${event.weddingId}/events/${event.id}`}
            className={pixelButtonClass("primary")}
          >
            Plan look
          </Link>
          <PixelButton variant="secondary" onClick={onEdit}>
            Edit
          </PixelButton>
          <PixelButton variant="secondary" onClick={onDelete}>
            Delete
          </PixelButton>
        </div>
      </div>
    </li>
  );
}
