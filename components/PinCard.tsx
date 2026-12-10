"use client";

import { useState, type ReactNode } from "react";
import { categoryLabel } from "./CategoryBadge";
import { SilkTile } from "./SilkTile";
import { wearStatus, wornHashtag, type ClosetItem } from "@/lib/board";

type PinCardProps = {
  item: ClosetItem;
  // When given, the photo and the fabric label become edit buttons that
  // open the item's form (the closet page); the home board and the stats
  // grid leave them as plain display.
  onEdit?: () => void;
  // Action buttons (Equip, Edit / Delete) pinned to the top right corner
  // of the photo. The card positions them; callers supply the buttons.
  children?: ReactNode;
};

// One pin of the masonry board: the photo (or the category's silk tile),
// the sewn-on fabric label and the worn-at hashtags. Shared by the home
// board, the closet and the stats never-worn grid.
export function PinCard({ item, onEdit, children }: PinCardProps) {
  const [failed, setFailed] = useState(false);
  const [lastPhoto, setLastPhoto] = useState(item.photoFileName);

  // A different photo gets a fresh chance to load; a failed one falls
  // back to the silk tile. Resetting during render (not in an effect)
  // keeps the fallback in sync with the prop without an extra render.
  if (item.photoFileName !== lastPhoto) {
    setLastPhoto(item.photoFileName);
    setFailed(false);
  }

  const showPhoto = item.photoFileName !== null && !failed;
  const editLabel = `Edit ${item.name}`;
  const media = showPhoto ? (
    // A plain img is intentional: the photos come from /api/uploads
    // at their natural size and keep their natural aspect ratio
    // here; a failed upload falls back to the category's silk tile.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/uploads/${item.photoFileName}`}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  ) : (
    <SilkTile category={item.category} />
  );
  const labelContent = (
    <>
      <b>{item.name}</b>
      <small>
        {categoryLabel(item.category)} · {wearStatus(item.plannedWears)}
      </small>
    </>
  );

  return (
    <figure className="pin">
      <div className="ph">
        {onEdit ? (
          // A real button so the photo opens the edit form from the
          // keyboard too; the action pills below are siblings, never
          // nested inside it.
          <button
            type="button"
            className="phBtn"
            aria-label={editLabel}
            onClick={onEdit}
          >
            {media}
          </button>
        ) : (
          media
        )}
        {children}
      </div>
      {onEdit ? (
        <button
          type="button"
          className="label labelBtn"
          aria-label={editLabel}
          onClick={onEdit}
        >
          {labelContent}
        </button>
      ) : (
        <div className="label">{labelContent}</div>
      )}
      <div className="tags">
        {item.usedAt.length === 0 ? (
          <span className="fresh">#never-worn</span>
        ) : (
          item.usedAt.map((entry) => (
            <span key={entry.eventId}>{wornHashtag(entry)}</span>
          ))
        )}
      </div>
    </figure>
  );
}
