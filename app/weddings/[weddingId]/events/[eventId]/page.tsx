"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  CategoryIcon,
  ITEM_CATEGORIES,
  categoryLabel,
} from "@/components/CategoryBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import type { ClosetItem, ClosetItemUsedAt } from "@/components/ItemCard";
import { HangerIcon, RingIcon } from "@/components/icons";
import { PixelButton, pixelButtonClass } from "@/components/PixelButton";
import {
  RepeatWarningDialog,
  type RepeatConflict,
} from "@/components/RepeatWarningDialog";
import { SilkTile } from "@/components/SilkTile";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import { normalizeCircle } from "@/lib/circle";
import { devanagariFor } from "@/lib/devanagari";
import { prettyDate, prettyTime } from "@/lib/dates";

type LookItem = {
  id: string;
  name: string;
  category: string;
  color: string | null;
  photoFileName: string | null;
  notes: string | null;
};

type LookData = {
  event: {
    id: string;
    weddingId: string;
    name: string;
    date: string;
    startTime: string | null;
    dressCode: string | null;
  };
  wedding: {
    id: string;
    coupleNames: string;
    circle: string;
    startDate: string;
    endDate: string;
  };
  items: LookItem[];
};

// From GET /api/weddings/[weddingId]: the wedding's events in date order,
// used only to place this event on the "Level N of M" line.
type WeddingEventsPayload = {
  wedding: { id: string; coupleNames: string };
  events: { id: string }[];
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

// How a picker item can be picked right now: available, already in this
// look, or an outfit pick while the outfit slot is full.
type PickerItemState = "available" | "in-look" | "outfit-full";

const UNKNOWN_ERROR = "Something went wrong. Please try again.";

// The five main slots of a look; OTHER pieces can join a look but do not
// count toward the SLOTS stat or the "Full look" seal.
const MAIN_SLOTS = ["OUTFIT", "JEWELRY", "SHOES", "BAG", "DUPATTA"] as const;

// The achievement seals, in display order.
const SEALS = [
  "No repeats in this crowd",
  "Full look, 5 of 5",
  "All fresh pieces",
] as const;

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

// How many other events a piece was worn at (its usedAt history minus
// this event).
function otherEventWears(usedAt: ClosetItemUsedAt[], eventId: string): number {
  return usedAt.filter((entry) => entry.eventId !== eventId).length;
}

// Rarity classes and labels by wears at other events: fresh (0),
// seen once (1), risk of being seen too often (2 or more).
function rarityClass(wears: number): string {
  return wears === 0 ? "r-fresh" : wears === 1 ? "r-seen" : "r-risk";
}

function rarityLabel(wears: number): string {
  return wears === 0 ? "FRESH" : wears === 1 ? "WORN ONCE" : "WORN OFTEN";
}

// First wears: pieces the closet shows with no usedAt entry for any other
// event (every entry is this event, or there are none).
function countFirstWears(
  items: LookItem[],
  closetById: Map<string, ClosetItem>,
  eventId: string,
): number {
  return items.filter((item) => {
    const closetItem = closetById.get(item.id);
    return (
      closetItem !== undefined &&
      closetItem.usedAt.every((entry) => entry.eventId === eventId)
    );
  }).length;
}

// Repeats in this crowd, same rule as the API: only outfits count, worn
// at another event of a wedding whose circle matches this one after
// trim + lowercase.
function countRepeats(
  items: LookItem[],
  closetById: Map<string, ClosetItem>,
  eventId: string,
  circle: string,
): number {
  const normalized = normalizeCircle(circle);
  return items.filter((item) => {
    const closetItem = closetById.get(item.id);
    return (
      item.category === "OUTFIT" &&
      closetItem !== undefined &&
      closetItem.usedAt.some(
        (entry) =>
          entry.eventId !== eventId &&
          normalizeCircle(entry.circle) === normalized,
      )
    );
  }).length;
}

// How many of the five main slots have at least one piece.
function filledMainSlots(items: LookItem[]): number {
  return MAIN_SLOTS.filter((category) =>
    items.some((item) => item.category === category),
  ).length;
}

// The three achievement seals as locked/unlocked flags, in display order.
function sealStates(data: LookData, closet: ClosetItem[]): boolean[] {
  const closetById = new Map(closet.map((item) => [item.id, item]));
  const firstWears = countFirstWears(data.items, closetById, data.event.id);
  const repeats = countRepeats(
    data.items,
    closetById,
    data.event.id,
    data.wedding.circle,
  );
  const pieces = data.items.length;
  return [
    pieces > 0 && repeats === 0,
    filledMainSlots(data.items) === MAIN_SLOTS.length,
    pieces > 0 && firstWears === pieces,
  ];
}

// The look (route 8), the closet with usedAt (route 13) and the wedding
// with its events (route 14) load together: the slots need the look, the
// picker needs the closet's wear history, and the level line needs the
// wedding's events in date order. A failed wedding fetch only hides the
// level line, so it is caught here and returned as null.
async function fetchLookData(eventId: string, weddingId: string) {
  const [eventPayload, closetPayload, weddingDetail] = await Promise.all([
    apiFetch<LookData>(`/api/events/${eventId}`),
    apiFetch<{ items: ClosetItem[] }>("/api/items"),
    apiFetch<WeddingEventsPayload>(`/api/weddings/${weddingId}`).catch(
      () => null,
    ),
  ]);
  return { eventPayload, closetPayload, weddingDetail };
}

// A photo fitted to its box, falling back to the category's silk tile when
// there is no photo or the file no longer loads (same reset trick as
// ItemTradingCard: a changed photo gets a fresh chance to load).
function ItemPhoto({
  category,
  photoFileName,
  alt,
  lazy = true,
}: {
  category: string;
  photoFileName: string | null;
  alt: string;
  lazy?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [lastPhoto, setLastPhoto] = useState(photoFileName);

  if (photoFileName !== lastPhoto) {
    setLastPhoto(photoFileName);
    setFailed(false);
  }

  if (photoFileName === null || failed) {
    return <SilkTile category={category} fillContainer className="h-full w-full" />;
  }
  return (
    // A plain img is intentional: the photos come from /api/uploads at
    // their natural size and are fitted to the box with object-fit.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/uploads/${photoFileName}`}
      alt={alt}
      loading={lazy ? "lazy" : undefined}
      onError={() => setFailed(true)}
    />
  );
}

type PickerButtonProps = {
  item: ClosetItem;
  state: PickerItemState;
  disabled: boolean;
  eventId: string;
  onPick: () => void;
};

// One notched tile in the inventory strip: thumbnail, name, rarity and
// where it was worn before. Blocked picks (already in the look, or an
// outfit while the outfit slot is full) stay disabled with their badge.
function PickerButton({
  item,
  state,
  disabled,
  eventId,
  onPick,
}: PickerButtonProps) {
  const blocked = state !== "available" || disabled;
  const wears = otherEventWears(item.usedAt, eventId);
  const where =
    item.usedAt.length === 0
      ? "Never worn"
      : `Worn at ${item.usedAt
          .map(
            (entry) => `${firstOfCouple(entry.coupleNames)}'s ${entry.eventName}`,
          )
          .join(", ")}`;
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        disabled={blocked}
        className={`slot h-full w-full ${rarityClass(wears)}${
          state === "in-look" ? " sel" : ""
        }`}
      >
        <span className="in">
          <span className="thumb" aria-hidden="true">
            <ItemPhoto
              category={item.category}
              photoFileName={item.photoFileName}
              alt=""
            />
          </span>
          <span className="nm">{item.name}</span>
          <span className="rar">{rarityLabel(wears)}</span>
          <span className="where">{where}</span>
          {state === "in-look" && (
            <span className="mt-1 inline-block rounded-full bg-rani px-2 py-0.5 text-xs leading-snug text-white">
              In this look
            </span>
          )}
          {state === "outfit-full" && (
            <span className="mt-1 inline-block rounded-full border border-line bg-panel px-2 py-0.5 text-xs leading-snug text-ink">
              Remove the current outfit first
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function LookBuilderView() {
  const params = useParams<{ weddingId: string; eventId: string }>();
  const { weddingId, eventId } = params;
  const [data, setData] = useState<LookData | null>(null);
  const [closet, setCloset] = useState<ClosetItem[] | null>(null);
  const [weddingDetail, setWeddingDetail] = useState<WeddingEventsPayload | null>(
    null,
  );
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<string>("OUTFIT");
  // True while an add/remove/confirm request (plus the refresh it
  // triggers) is running, so the picker can't double-send.
  const [pending, setPending] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [repeatWarning, setRepeatWarning] = useState<RepeatWarning | null>(
    null,
  );
  // The slot whose tile plays the .pop animation after a successful add.
  const [popSlot, setPopSlot] = useState<string | null>(null);
  // The gold chip shown while an achievement unlocks (null = hidden).
  const [unlockToast, setUnlockToast] = useState<string | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchLookData(eventId, weddingId)
      .then(({ eventPayload, closetPayload, weddingDetail }) => {
        if (cancelled) return;
        setData(eventPayload);
        setCloset(closetPayload.items);
        setWeddingDetail(weddingDetail);
        setNotFound(false);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(
            err instanceof ApiError ? err.message : UNKNOWN_ERROR,
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, weddingId, reloadKey]);

  useEffect(() => {
    return () => {
      if (popTimerRef.current !== null) {
        window.clearTimeout(popTimerRef.current);
      }
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  async function refreshLook() {
    const { eventPayload, closetPayload, weddingDetail } = await fetchLookData(
      eventId,
      weddingId,
    );
    setData(eventPayload);
    setCloset(closetPayload.items);
    setWeddingDetail(weddingDetail);
    return { eventPayload, closetPayload };
  }

  async function addItem(itemId: string, confirm = false) {
    if (pending) return;
    setPending(true);
    // The seals before the add, so a locked -> unlocked switch can be
    // toasted once the look has refreshed.
    const sealsBefore =
      data !== null && closet !== null ? sealStates(data, closet) : null;
    try {
      const payload = await apiFetch<unknown>(`/api/events/${eventId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          ...(confirm ? { confirm: true } : {}),
        }),
      });
      if (isWarningResponse(payload)) {
        setRepeatWarning({
          itemId,
          message: payload.message,
          conflicts: payload.conflicts,
        });
        return;
      }
      setRepeatWarning(null);
      const closetItem = closet?.find((entry) => entry.id === itemId);
      setAnnouncement(
        `Added ${closetItem?.name ?? "item"} to the look`,
      );
      const { eventPayload, closetPayload } = await refreshLook();
      if (closetItem !== undefined) {
        setPopSlot(closetItem.category);
        if (popTimerRef.current !== null) {
          window.clearTimeout(popTimerRef.current);
        }
        popTimerRef.current = window.setTimeout(() => setPopSlot(null), 600);
      }
      if (sealsBefore !== null) {
        const sealsAfter = sealStates(eventPayload, closetPayload.items);
        const unlocked = sealsAfter.findIndex(
          (on, index) => on && sealsBefore[index] === false,
        );
        if (unlocked >= 0) {
          setUnlockToast(`Achievement unlocked: ${SEALS[unlocked]}`);
          if (unlockTimerRef.current !== null) {
            window.clearTimeout(unlockTimerRef.current);
          }
          unlockTimerRef.current = window.setTimeout(
            () => setUnlockToast(null),
            2600,
          );
        }
      }
    } catch (err) {
      setRepeatWarning(null);
      setActionError(
        err instanceof ApiError ? err.message : UNKNOWN_ERROR,
      );
    } finally {
      setPending(false);
    }
  }

  async function removeItem(item: LookItem) {
    if (pending) return;
    setPending(true);
    try {
      await apiFetch(`/api/events/${eventId}/items/${item.id}`, {
        method: "DELETE",
      });
      setAnnouncement(`Removed ${item.name} from the look`);
      await refreshLook();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : UNKNOWN_ERROR,
      );
    } finally {
      setPending(false);
    }
  }

  if (data === null && !notFound && loadError === null) {
    return (
      <Window title="Look builder">
        <p className="py-4 text-center">Loading the look...</p>
      </Window>
    );
  }

  if (notFound) {
    return (
      <Window title="Event not found">
        <EmptyState
          icon={<RingIcon className="h-8 w-8" />}
          message="We couldn't find that event"
          action={
            <Link href="/weddings" className={pixelButtonClass("primary")}>
              Back to weddings
            </Link>
          }
        />
      </Window>
    );
  }

  if (loadError !== null) {
    return (
      <Window title="Look builder">
        <EmptyState
          icon={<RingIcon className="h-8 w-8" />}
          message={loadError}
          action={
            <PixelButton onClick={() => setReloadKey((key) => key + 1)}>
              Retry
            </PixelButton>
          }
        />
      </Window>
    );
  }

  if (data === null || closet === null) {
    return (
      <Window title="Look builder">
        <p className="py-4 text-center">Loading the look...</p>
      </Window>
    );
  }

  const { event, wedding, items } = data;

  const devanagari = devanagariFor(event.name);
  // "Level 2 of 3" from the wedding's events in date order; without that
  // payload (or when the URL's weddingId does not match the event) the
  // line degrades to just the couple names.
  const siblingEvents = weddingDetail?.events;
  const levelIndex =
    siblingEvents?.findIndex((entry) => entry.id === event.id) ?? -1;
  const levelPrefix =
    siblingEvents !== undefined && levelIndex >= 0
      ? `Level ${levelIndex + 1} of ${siblingEvents.length} · `
      : "";

  const header = (
    <header className="lvl">
      <div>
        <div className="px">
          {levelPrefix}
          {wedding.coupleNames}
        </div>
        <h1 className="disp">
          {event.name}
          {devanagari !== null && (
            <span className="dev" lang="hi" aria-hidden="true">
              {" "}
              {devanagari}
            </span>
          )}
        </h1>
        <p>
          {prettyDate(event.date)}
          {event.startTime !== null ? ` · ${prettyTime(event.startTime)}` : ""}
          {event.dressCode !== null ? ` · Dress code: ${event.dressCode}` : ""}
        </p>
      </div>
      <Link
        href={`/weddings/${weddingId}`}
        className={pixelButtonClass("secondary")}
      >
        Back to {wedding.coupleNames}
      </Link>
    </header>
  );

  if (closet.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Window title="Pick from your closet">
          <EmptyState
            icon={<HangerIcon className="h-8 w-8" />}
            message="Your closet is empty. Add pieces first to build this look."
            action={
              <Link href="/closet" className={pixelButtonClass("primary")}>
                Go to your closet
              </Link>
            }
          />
        </Window>
      </div>
    );
  }

  const closetById = new Map(closet.map((item) => [item.id, item]));
  const outfit = items.find((item) => item.category === "OUTFIT") ?? null;
  const inLookIds = new Set(items.map((item) => item.id));
  const pickerItems = closet.filter(
    (item) => item.category === selectedSlot,
  );

  function pickerItemState(item: ClosetItem): PickerItemState {
    if (inLookIds.has(item.id)) return "in-look";
    if (selectedSlot === "OUTFIT" && outfit !== null) return "outfit-full";
    return "available";
  }

  // Stats, from the same first-wear and repeat logic as before.
  const firstWears = countFirstWears(items, closetById, event.id);
  const repeats = countRepeats(items, closetById, event.id, wedding.circle);
  const filledSlots = filledMainSlots(items);
  const freshnessPct =
    items.length === 0 ? 0 : Math.round((100 * firstWears) / items.length);
  const seals = sealStates(data, closet);

  // The hero label counts only wears at other events.
  const outfitOtherWears =
    outfit !== null
      ? otherEventWears(
          closetById.get(outfit.id)?.usedAt ?? [],
          event.id,
        )
      : 0;
  const outfitStatusLabel =
    outfitOtherWears === 0
      ? "Outfit · first wear"
      : outfitOtherWears === 1
        ? "Outfit · worn once"
        : `Outfit · worn ${outfitOtherWears} times`;

  return (
    <div className="flex flex-col">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {/* The Mughal arch clip path the hero photo is cut with. */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        className="absolute"
      >
        <defs>
          <clipPath id="arch" clipPathUnits="objectBoundingBox">
            <path d="M0 1 L0 .3 C0 .17 .16 .115 .3 .1 C.39 .09 .45 .05 .5 0 C.55 .05 .61 .09 .7 .1 C.84 .115 1 .17 1 .3 L1 1Z" />
          </clipPath>
        </defs>
      </svg>

      {/* Achievement chip: fixed to the top center while visible. */}
      <div
        role="status"
        aria-live="polite"
        className={unlockToast !== null ? "unlock on" : "unlock"}
      >
        {unlockToast}
      </div>

      {header}

      <div className="load">
        <div className="hero">
          <div className="cl">
            {outfit !== null ? (
              <ItemPhoto
                category="OUTFIT"
                photoFileName={outfit.photoFileName}
                alt={`${outfit.name}, the outfit for this event`}
                lazy={false}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-soft">No outfit yet</p>
                <PixelButton onClick={() => setSelectedSlot("OUTFIT")}>
                  Choose an outfit
                </PixelButton>
              </div>
            )}
          </div>
          <svg
            className="o"
            viewBox="0 0 100 133"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M1 133 L1 40 C1 23 17 16 30 13.3 C39 12 45 6.7 50 1 C55 6.7 61 12 70 13.3 C83 16 99 23 99 40 L99 133"
              fill="none"
              stroke="#C9A04A"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {outfit !== null && (
            <div className="label">
              <b>{outfit.name}</b>
              <small>{outfitStatusLabel}</small>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div
            role="group"
            aria-label="Look slots by category"
            className="slotGrid"
          >
            {ITEM_CATEGORIES.map((category) => {
              const inSlot = items.filter(
                (item) => item.category === category,
              );
              const first = inSlot[0] ?? null;
              const wears =
                first !== null
                  ? otherEventWears(
                      closetById.get(first.id)?.usedAt ?? [],
                      event.id,
                    )
                  : 0;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selectedSlot === category}
                  aria-controls="look-picker"
                  onClick={() => setSelectedSlot(category)}
                  className={`slot${first === null ? "" : ` ${rarityClass(wears)}`}${
                    selectedSlot === category ? " sel" : ""
                  }${popSlot === category ? " pop" : ""}`}
                >
                  <span className="in">
                    <span className="thumb" aria-hidden="true">
                      {first === null ? (
                        "+"
                      ) : (
                        <ItemPhoto
                          category={category}
                          photoFileName={first.photoFileName}
                          alt=""
                        />
                      )}
                    </span>
                    <span className="cat">
                      {categoryLabel(category).toUpperCase()}
                    </span>
                    <span
                      className={`nm${first === null ? " text-soft" : ""}`}
                    >
                      {first === null ? "Empty slot" : first.name}
                    </span>
                    {first !== null && (
                      <span className="rar">{rarityLabel(wears)}</span>
                    )}
                    {inSlot.length > 1 && (
                      <span className="count">{inSlot.length} pieces</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <section aria-label="In this look" className="mt-4">
            <h3 className="font-display text-2xl leading-tight text-ink">
              In this look
            </h3>
            {items.length === 0 ? (
              <p className="mt-2 text-sm text-soft">
                Nothing yet. Pick pieces from the inventory below.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 border-b border-line py-1.5 last:border-b-0"
                  >
                    <span className="min-w-0 break-words text-sm font-medium">
                      {item.name}
                    </span>
                    <PixelButton
                      variant="secondary"
                      onClick={() => removeItem(item)}
                      disabled={pending}
                      aria-label={`Remove ${item.name}`}
                    >
                      Remove
                    </PixelButton>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="statsBox" role="group" aria-label="Look stats">
            <div>
              <div className="px" aria-hidden="true">
                FRESHNESS
              </div>
              <div className="v disp" aria-hidden="true">
                {freshnessPct}%
              </div>
              <span className="sr-only">
                Freshness {freshnessPct} percent
              </span>
            </div>
            <div>
              <div className="px" aria-hidden="true">
                REPEATS
              </div>
              <div className="v disp" aria-hidden="true">
                {repeats}
              </div>
              <span className="sr-only">Repeats {repeats} in this crowd</span>
            </div>
            <div>
              <div className="px" aria-hidden="true">
                SLOTS
              </div>
              <div className="v disp" aria-hidden="true">
                {filledSlots}/5
              </div>
              <span className="sr-only">{filledSlots} of 5 slots filled</span>
            </div>
          </div>

          <ul className="ach" aria-label="Achievement seals">
            {seals.map((on, index) => (
              <li key={SEALS[index]} className={`seal${on ? " on" : ""}`}>
                <i aria-hidden="true" />
                {SEALS[index]}
                {on ? null : " (locked)"}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="inv" aria-label="Inventory">
        <h3 className="disp">
          Inventory: {categoryLabel(selectedSlot).toLowerCase()}
        </h3>
        <div id="look-picker">
          {pickerItems.length === 0 ? (
            <EmptyState
              icon={<CategoryIcon category={selectedSlot} className="h-8 w-8" />}
              message={`No ${categoryLabel(selectedSlot).toLowerCase()} in your closet yet.`}
              action={
                <Link href="/closet" className={pixelButtonClass("primary")}>
                  Go to your closet
                </Link>
              }
            />
          ) : (
            <ul className="strip">
              {pickerItems.map((item) => (
                <PickerButton
                  key={item.id}
                  item={item}
                  state={pickerItemState(item)}
                  disabled={pending}
                  eventId={event.id}
                  onPick={() => addItem(item.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      {repeatWarning !== null && (
        <RepeatWarningDialog
          message={repeatWarning.message}
          conflicts={repeatWarning.conflicts}
          busy={pending}
          onPickAnother={() => setRepeatWarning(null)}
          onWearAnyway={() => addItem(repeatWarning.itemId, true)}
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

export default function LookBuilderPage() {
  return (
    <Suspense
      fallback={
        <Window title="Look builder">
          <p className="py-4 text-center">Loading the look...</p>
        </Window>
      }
    >
      <LookBuilderView />
    </Suspense>
  );
}
