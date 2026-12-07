"use client";

import Link from "next/link";
import { PixelButton } from "./PixelButton";
import { prettyDate } from "@/lib/dates";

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

type WeddingCardProps = {
  wedding: WeddingSummary;
  faded?: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

export function WeddingCard({
  wedding,
  faded = false,
  onEdit,
  onDelete,
}: WeddingCardProps) {
  const eventCount = wedding.eventCount ?? 0;
  return (
    <li
      className={`rounded-xl border-2 border-panel-border bg-panel px-3 py-3 ${
        faded ? "opacity-60" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="font-semibold">
            <Link
              href={`/weddings/${wedding.id}`}
              className="text-plum underline-offset-2 hover:underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac"
            >
              {wedding.coupleNames}
            </Link>
          </p>
          <p className="text-sm text-rose">
            {wedding.city} — {prettyDate(wedding.startDate)} to{" "}
            {prettyDate(wedding.endDate)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border-2 border-plum bg-soft-pink px-2.5 py-0.5 text-sm leading-snug text-plum">
              {wedding.circle}
            </span>
            <span className="text-sm text-rose">
              {eventCount} {eventCount === 1 ? "event" : "events"}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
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
