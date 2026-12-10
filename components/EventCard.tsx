"use client";

import { useState } from "react";
import Link from "next/link";
import { PixelButton, pixelButtonClass } from "./PixelButton";
import { SilkTile } from "./SilkTile";
import { devanagariFor } from "@/lib/devanagari";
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

// A small square thumbnail of a look piece: the photo, or the category's
// silk tile while there is none.
function PieceThumb({ item }: { item: LookItem }) {
  const [failed, setFailed] = useState(false);
  const showPhoto = item.photoFileName !== null && !failed;
  return (
    <div
      role="img"
      aria-label={item.name}
      title={item.name}
      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-bg2"
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/uploads/${item.photoFileName}`}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <SilkTile category={item.category} fillContainer />
      )}
    </div>
  );
}

export function EventCard({ event, onEdit, onDelete }: EventCardProps) {
  const items = event.items ?? [];
  const devanagari = devanagariFor(event.name);
  return (
    <li className="rounded-xl border border-line bg-panel px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="disp text-2xl leading-snug text-ink">
            {event.name}
            {devanagari !== null && (
              <span
                className="dev ml-2 text-lg text-soft"
                lang="hi"
                aria-hidden="true"
              >
                {devanagari}
              </span>
            )}
          </p>
          <p className="mt-1 text-sm text-soft">
            {prettyDate(event.date)}
            {event.startTime ? ` — ${prettyTime(event.startTime)}` : ""}
          </p>
          {event.dressCode !== null && (
            <p className="mt-1 text-sm text-ink">
              Dress code: {event.dressCode}
            </p>
          )}
          <div className="mt-3">
            {items.length === 0 ? (
              <p className="text-sm text-soft">No outfit yet</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {items.map((item) => (
                    <PieceThumb key={item.id} item={item} />
                  ))}
                </div>
                <p className="mt-2 text-sm font-medium">
                  {items.map((item) => item.name).join(", ")}
                </p>
              </>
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
