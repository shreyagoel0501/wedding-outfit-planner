"use client";

import { useState } from "react";
import { CategoryIcon, categoryFillColor, categoryLabel } from "./CategoryBadge";
import type { ClosetItemUsedAt } from "./ItemCard";
import { DressForm } from "./DressForm";
import { SparkleIcon } from "./icons";

// "Priya & Arjun" -> "Priya", "Meera and Rohan" -> "Meera"; with no
// separator, the full couple names are used.
function firstOfCouple(coupleNames: string): string {
  const separator = / (?:&|and) /i.exec(coupleNames);
  const first =
    separator === null ? coupleNames : coupleNames.slice(0, separator.index);
  return first.trim();
}

function eventPillLabel(entry: ClosetItemUsedAt): string {
  return `${firstOfCouple(entry.coupleNames)}'s ${entry.eventName}`;
}

const pillClass =
  "break-words rounded-full border border-line bg-panel px-2 py-px leading-snug text-ink";

type ItemTradingCardProps = {
  name: string;
  category: string;
  photoFileName: string | null;
  // Where the item is worn, sorted by date.
  usedAt: ClosetItemUsedAt[];
  size: "large" | "small";
};

// A collectible-style card for a closet item: pastel body, category pill
// and sparkles up top, the photo in a white 3:4 frame (the DressForm
// placeholder when there is no photo), name and wear pills at the bottom.
// The name wraps onto as many lines as it needs with the pill row pinned
// to the bottom, so cards in a grid row line up.
export function ItemTradingCard({
  name,
  category,
  photoFileName,
  usedAt,
  size,
}: ItemTradingCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [lastPhoto, setLastPhoto] = useState(photoFileName);

  // A different photo gets a fresh chance to load; a failed one falls back
  // to the plain dress form. Resetting during render (not in an effect)
  // keeps the fallback in sync with the prop without an extra render.
  if (photoFileName !== lastPhoto) {
    setLastPhoto(photoFileName);
    setImageFailed(false);
  }

  const large = size === "large";
  const showPhoto = photoFileName !== null && !imageFailed;
  const shownEvents = usedAt.slice(0, 2);
  const extraEvents = usedAt.length - shownEvents.length;

  return (
    <div
      className={`flex flex-col gap-2 rounded-[14px] border border-gold p-2 shadow-[0_6px_18px_rgba(110,60,30,0.14)] ${
        large ? "w-[260px] max-w-full" : "h-full w-full"
      }`}
      style={{ backgroundColor: categoryFillColor(category) }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-panel py-0.5 pl-1.5 pr-2">
          <CategoryIcon
            category={category}
            className={`text-ink ${large ? "h-3.5 w-3.5" : "h-3 w-3"}`}
          />
          <span className="font-pixel text-base leading-none text-ink">
            {categoryLabel(category)}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="flex items-center gap-1 text-gold-text/70"
        >
          <SparkleIcon className="h-3 w-3" />
          <SparkleIcon className="h-4 w-4" />
        </span>
      </div>
      <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-line bg-panel">
        {showPhoto ? (
          // A plain img is intentional: the photos come from /api/uploads
          // at their natural size and are fitted with object-fit.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/uploads/${photoFileName}`}
            alt={name}
            loading={large ? undefined : "lazy"}
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <DressForm category={category} size={size} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 rounded-lg bg-panel px-2 py-1.5">
        <p
          className={`break-words font-pixel leading-tight text-ink ${
            large ? "text-3xl" : "text-2xl"
          }`}
        >
          {name}
        </p>
        <div
          className={`flex flex-wrap items-start gap-1 ${large ? "text-sm" : "text-xs"}`}
        >
          {shownEvents.length === 0 ? (
            <span
              className={`${pillClass} text-soft`}
            >
              Never worn
            </span>
          ) : (
            <>
              {shownEvents.map((entry) => (
                <span key={entry.eventId} className={pillClass}>
                  {eventPillLabel(entry)}
                </span>
              ))}
              {extraEvents > 0 && (
                <span className={pillClass}>+{extraEvents} more</span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
