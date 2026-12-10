"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  categoryLabel,
  ITEM_CATEGORIES,
} from "@/components/CategoryBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { EQUIP_REFRESH_EVENT } from "@/components/LookMeter";
import type { ClosetItem } from "@/components/ItemCard";
import { RingIcon } from "@/components/icons";
import { PixelButton, pixelButtonClass } from "@/components/PixelButton";
import {
  RepeatWarningDialog,
  type RepeatConflict,
} from "@/components/RepeatWarningDialog";
import { SilkTile } from "@/components/SilkTile";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import { devanagariFor } from "@/lib/devanagari";
import { parseDateString, prettyTime, todayString } from "@/lib/dates";

type WeddingSummary = {
  id: string;
  coupleNames: string;
  city: string;
  circle: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  eventCount?: number;
};

type LookItem = {
  id: string;
  name: string;
  category: string;
  photoFileName: string | null;
};

type BoardEvent = {
  id: string;
  weddingId: string;
  name: string;
  date: string;
  startTime: string | null;
  dressCode: string | null;
  items: LookItem[];
};

type WeddingDetailPayload = {
  wedding: WeddingSummary;
  events: BoardEvent[];
};

type BoardData = {
  weddings: WeddingSummary[];
  items: ClosetItem[];
  details: WeddingDetailPayload[];
};

type AddItemWarning = {
  warning: true;
  message: string;
  conflicts: RepeatConflict[];
};

type RepeatWarning = {
  itemId: string;
  message: string;
  conflicts: RepeatConflict[];
};

const UNKNOWN_ERROR = "Something went wrong. Please try again.";

// The five slots of a look, in display order.
const SLOTS = ["OUTFIT", "JEWELRY", "SHOES", "BAG", "DUPATTA"] as const;

const CHIP_TABS = [
  { value: "ALL", label: "All" },
  ...ITEM_CATEGORIES.map((category) => ({
    value: category,
    label: categoryLabel(category),
  })),
];

const MONTHS_FULL = [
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

// Decorative silk tiles fill photo gaps in this fixed rotation.
const FILLER_CATEGORIES = ["JEWELRY", "SHOES", "BAG"] as const;

function isWarningResponse(payload: unknown): payload is AddItemWarning {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as { warning?: unknown }).warning === true
  );
}

// "Priya & Arjun" -> "Priya", "Meera and Rohan" -> "Meera"; with no
// separator, the full couple names are used.
function firstOfCouple(coupleNames: string): string {
  const separator = / (?:&|and) /i.exec(coupleNames);
  const first =
    separator === null ? coupleNames : coupleNames.slice(0, separator.index);
  return first.trim();
}

function joinAnd(parts: string[]): string {
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

// Serialized events sort by "YYYY-MM-DD", then "HH:MM" with a missing
// start time last, then id as the tie-break.
function compareBoardEvents(a: BoardEvent, b: BoardEvent): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.startTime !== b.startTime) {
    if (a.startTime === null) return 1;
    if (b.startTime === null) return -1;
    return a.startTime < b.startTime ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// Whole days from today to the event date (both "YYYY-MM-DD" strings).
function daysFromToday(eventDate: string, today: string): number | null {
  const eventMs = parseDateString(eventDate)?.getTime();
  const todayMs = parseDateString(today)?.getTime();
  if (eventMs === undefined || todayMs === undefined) return null;
  return Math.round((eventMs - todayMs) / 86400000);
}

function countdownLabel(eventDate: string, today: string): string {
  const days = daysFromToday(eventDate, today);
  if (days === null || days < 0) return "";
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

// "Saturday December 20, 7:00 PM" from a serialized event.
function longDateLine(event: Pick<BoardEvent, "date" | "startTime">): string {
  const parsed = parseDateString(event.date);
  const parts = event.date.split("-").map(Number);
  const weekday =
    parsed === null
      ? ""
      : parsed.toLocaleDateString("en-US", {
          weekday: "long",
          timeZone: "UTC",
        });
  const monthName = MONTHS_FULL[parts[1] - 1] ?? "";
  const monthDay =
    monthName !== "" && parts[2] !== undefined
      ? `${monthName} ${parts[2]}`
      : event.date;
  const base = `${weekday} ${monthDay}`.trim();
  return event.startTime !== null
    ? `${base}, ${prettyTime(event.startTime)}`
    : base;
}

// "January 2027" from "YYYY-MM-DD".
function monthYear(iso: string): string {
  const parts = iso.split("-").map(Number);
  const monthName = MONTHS_FULL[parts[1] - 1];
  return monthName !== undefined && parts[0] !== undefined
    ? `${monthName} ${parts[0]}`
    : iso;
}

function wearStatus(plannedWears: number): string {
  if (plannedWears === 0) return "Fresh, never worn";
  if (plannedWears === 1) return "Worn once";
  return `Worn ${plannedWears} times`;
}

// The pin photo at its natural aspect ratio; a failed upload falls back to
// the category's silk tile.
function PinPhoto({ item }: { item: ClosetItem }) {
  const [failed, setFailed] = useState(false);
  if (item.photoFileName === null || failed) {
    return <SilkTile category={item.category} />;
  }
  return (
    // A plain img is intentional: the photos come from /api/uploads at
    // their natural size and keep their natural aspect ratio here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/uploads/${item.photoFileName}`}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function HomePage() {
  const [data, setData] = useState<BoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [today, setToday] = useState("");
  const [category, setCategory] = useState("ALL");
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [repeatWarning, setRepeatWarning] = useState<RepeatWarning | null>(
    null,
  );
  // True once the board has loaded, so later failures can keep the board
  // on screen and report the problem in a dialog instead.
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const weddingsPayload = await apiFetch<{
          weddings: WeddingSummary[];
        }>("/api/weddings");
        const todayValue = todayString();
        // Every wedding: its detail payload carries the events used for
        // the up next post, the boards and Equip.
        const [itemsPayload, ...details] = await Promise.all([
          apiFetch<{ items: ClosetItem[] }>("/api/items"),
          ...weddingsPayload.weddings.map((wedding) =>
            apiFetch<WeddingDetailPayload>(`/api/weddings/${wedding.id}`),
          ),
        ]);
        if (cancelled) return;
        setToday(todayValue);
        setData({
          weddings: weddingsPayload.weddings,
          items: itemsPayload.items,
          details,
        });
        setError(null);
        loadedRef.current = true;
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof ApiError ? err.message : UNKNOWN_ERROR;
        // A failed refresh keeps the loaded board and reports the error
        // as a dialog; a failed first load shows the error state.
        if (loadedRef.current) {
          setActionError(message);
        } else {
          setError(message);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = data === null && error === null;

  const weddings = data?.weddings ?? [];
  const items = data?.items ?? [];
  const details = data?.details ?? [];
  const detailById = new Map(details.map((detail) => [detail.wedding.id, detail]));

  const allEvents = details
    .flatMap((detail) => detail.events)
    .sort(compareBoardEvents);
  const upNext =
    today === ""
      ? null
      : (allEvents.find((event) => event.date >= today) ?? null);
  const upNextWedding = upNext
    ? (detailById.get(upNext.weddingId)?.wedding ?? null)
    : null;
  const upNextDevanagari = upNext ? devanagariFor(upNext.name) : null;
  const inLookIds = new Set(upNext?.items.map((item) => item.id) ?? []);

  const equippedCategories = new Set(
    upNext?.items.map((item) => item.category) ?? [],
  );
  const filledSlots = SLOTS.filter((slot) => equippedCategories.has(slot));
  const openSlots = SLOTS.filter((slot) => !equippedCategories.has(slot)).map(
    (slot) => categoryLabel(slot).toLowerCase(),
  );
  const slotSentence =
    upNext === null
      ? ""
      : filledSlots.length === SLOTS.length
        ? "Full look"
        : `${filledSlots.length} of ${SLOTS.length} slots equipped · ${joinAnd(openSlots)} still open`;

  const filteredItems = items.filter(
    (item) => category === "ALL" || item.category === category,
  );

  const upcomingWeddings = weddings
    .filter((wedding) => today !== "" && wedding.endDate >= today)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const pastWeddings = weddings
    .filter((wedding) => today === "" || wedding.endDate < today)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const orderedWeddings = [...upcomingWeddings, ...pastWeddings];
  const eventTotal = weddings.reduce(
    (sum, wedding) => sum + (wedding.eventCount ?? 0),
    0,
  );

  async function equip(itemId: string, confirm = false) {
    if (upNext === null || busy) return;
    setBusy(true);
    try {
      const payload = await apiFetch<unknown>(
        `/api/events/${upNext.id}/items`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemId,
            ...(confirm ? { confirm: true } : {}),
          }),
        },
      );
      if (isWarningResponse(payload)) {
        setRepeatWarning({
          itemId,
          message: payload.message,
          conflicts: payload.conflicts,
        });
        return;
      }
      setRepeatWarning(null);
      const itemName = items.find((item) => item.id === itemId)?.name ?? "item";
      setAnnouncement(`Added ${itemName} to ${upNext.name}`);
      // Keep the HUD meter current after the look changed.
      window.dispatchEvent(new Event(EQUIP_REFRESH_EVENT));
      setReloadKey((key) => key + 1);
    } catch (err) {
      setRepeatWarning(null);
      setActionError(err instanceof ApiError ? err.message : UNKNOWN_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Window title="Wedding season board">
        <p className="py-4 text-center">Loading the board...</p>
      </Window>
    );
  }

  if (error !== null) {
    return (
      <Window title="Wedding season board">
        <EmptyState
          icon={<RingIcon className="h-8 w-8" />}
          message={error}
          action={
            <PixelButton onClick={() => setReloadKey((key) => key + 1)}>
              Retry
            </PixelButton>
          }
        />
      </Window>
    );
  }

  return (
    <div className="flex flex-col">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <div className="boardTop">
        <article className="post" aria-label="Up next">
          <div className="k">Up next</div>
          {upNext !== null && upNextWedding !== null ? (
            <>
              <h2 className="disp">
                {upNext.name}
                {upNextDevanagari !== null && (
                  <span className="dev" lang="hi" aria-hidden="true">
                    {" "}
                    {upNextDevanagari}
                  </span>
                )}
                <span className="count">
                  {countdownLabel(upNext.date, today)}
                </span>
              </h2>
              <p>
                {upNextWedding.coupleNames} · {longDateLine(upNext)}
              </p>
              <div className="slots5" role="img" aria-label={slotSentence}>
                {SLOTS.map((slot) => (
                  <span
                    key={slot}
                    className={equippedCategories.has(slot) ? "f" : undefined}
                  />
                ))}
              </div>
              <p className="slotNote">{slotSentence}</p>
              <Link
                className="cta"
                href={`/weddings/${upNext.weddingId}/events/${upNext.id}`}
              >
                Open loadout
              </Link>
            </>
          ) : (
            <>
              <h2 className="disp">No functions coming up</h2>
              <p>
                Add a wedding and its functions to start planning the looks.
              </p>
              <Link className="cta" href="/weddings">
                Go to weddings
              </Link>
            </>
          )}
        </article>

        <div>
          <div className="filterHead">
            <h3 className="disp">Your closet</h3>
            <span className="note">
              {items.length} pieces · Equip adds a piece to the up next look
            </span>
          </div>
          <div className="chips" role="group" aria-label="Filter by category">
            {CHIP_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className="chip"
                aria-pressed={category === tab.value}
                onClick={() => setCategory(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/weddings" className={pixelButtonClass("secondary")}>
              Add a wedding
            </Link>
            <Link href="/closet" className={pixelButtonClass("secondary")}>
              Add to closet
            </Link>
          </div>
        </div>
      </div>

      <div className="secHead">
        <h3 className="disp">Wedding boards</h3>
        <span className="note">
          {weddings.length} {weddings.length === 1 ? "wedding" : "weddings"} ·{" "}
          {eventTotal} {eventTotal === 1 ? "function" : "functions"}
        </span>
      </div>
      {orderedWeddings.length === 0 ? (
        <p className="note mt-4">
          No weddings yet. Add your first wedding to start the boards.
        </p>
      ) : (
        <div className="boards">
          {orderedWeddings.map((wedding) => {
            const detail = detailById.get(wedding.id);
            const events = [...(detail?.events ?? [])].sort(compareBoardEvents);
            const photos = events
              .flatMap((event) => event.items.map((item) => item.photoFileName))
              .filter((photo): photo is string => photo !== null)
              .slice(0, 3);
            const past = today !== "" && wedding.endDate < today;
            return (
              <Link
                key={wedding.id}
                href={`/weddings/${wedding.id}`}
                className="bd"
              >
                <div className="cov">
                  {photos.map((photo, index) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={photo}
                      src={`/api/uploads/${photo}`}
                      alt=""
                      className={index === 0 ? "lead" : undefined}
                    />
                  ))}
                  {Array.from(
                    { length: Math.max(0, 3 - photos.length) },
                    (_, index) => {
                      const filler =
                        FILLER_CATEGORIES[(photos.length + index) % 3];
                      return (
                        <SilkTile
                          key={`filler-${index}`}
                          category={filler}
                          fillContainer
                          className={
                            photos.length === 0 && index === 0
                              ? "lead"
                              : undefined
                          }
                        />
                      );
                    },
                  )}
                </div>
                <h4 className="disp">
                  {wedding.coupleNames}
                  {past && (
                    <span className="pastTag px">PAST</span>
                  )}
                </h4>
                <p>
                  {events.length === 0
                    ? "No functions planned"
                    : `${events.map((event) => event.name).join(", ")} · ${monthYear(wedding.startDate)}`}
                </p>
              </Link>
            );
          })}
        </div>
      )}

      <div className="secHead">
        <h3 className="disp">All pieces</h3>
        <span className="note">
          {filteredItems.length === items.length
            ? `${items.length} ${items.length === 1 ? "piece" : "pieces"}`
            : `${filteredItems.length} of ${items.length} pieces`}
        </span>
      </div>
      {filteredItems.length === 0 ? (
        <p className="note mt-4">
          {items.length === 0
            ? "Your closet is empty. Add pieces to pin them here."
            : `No ${categoryLabel(category).toLowerCase()} in your closet yet.`}
        </p>
      ) : (
        <div className="masonry">
          {filteredItems.map((item) => (
            <figure key={item.id} className="pin">
              <div className="ph">
                <PinPhoto item={item} />
                {upNext !== null && inLookIds.has(item.id) ? (
                  <span className="inlook">In the look</span>
                ) : upNext !== null &&
                  item.category === "OUTFIT" &&
                  equippedCategories.has("OUTFIT") ? (
                  <span className="inlook">Outfit slot full</span>
                ) : upNext !== null ? (
                  <button
                    type="button"
                    className="equip"
                    disabled={busy}
                    aria-label={`Equip ${item.name} for ${upNext.name}`}
                    onClick={() => equip(item.id)}
                  >
                    Equip
                  </button>
                ) : null}
              </div>
              <div className="label">
                <b>{item.name}</b>
                <small>
                  {categoryLabel(item.category)} ·{" "}
                  {wearStatus(item.plannedWears)}
                </small>
              </div>
              <div className="tags">
                {item.usedAt.length === 0 ? (
                  <span className="fresh">#never-worn</span>
                ) : (
                  item.usedAt.map((entry) => (
                    <span key={entry.eventId}>
                      #{firstOfCouple(entry.coupleNames).toLowerCase()}
                      s-{entry.eventName.toLowerCase().replace(/\s+/g, "-")}
                    </span>
                  ))
                )}
              </div>
            </figure>
          ))}
        </div>
      )}

      {repeatWarning !== null && (
        <RepeatWarningDialog
          message={repeatWarning.message}
          conflicts={repeatWarning.conflicts}
          busy={busy}
          onPickAnother={() => setRepeatWarning(null)}
          onWearAnyway={() => equip(repeatWarning.itemId, true)}
        />
      )}

      {actionError !== null && (
        <ErrorDialog
          message={actionError}
          onClose={() => setActionError(null)}
        />
      )}
    </div>
  );
}
