"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CategoryIcon,
  ITEM_CATEGORIES,
  categoryLabel,
} from "@/components/CategoryBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import type { ClosetItem } from "@/components/ItemCard";
import { ItemTradingCard } from "@/components/ItemTradingCard";
import { ArrowLeftIcon, HangerIcon, RingIcon } from "@/components/icons";
import { PixelButton, pixelButtonClass } from "@/components/PixelButton";
import {
  RepeatWarningDialog,
  type RepeatConflict,
} from "@/components/RepeatWarningDialog";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import { normalizeCircle } from "@/lib/circle";
import { prettyDate, prettyTime } from "@/lib/dates";

type LookItem = {
  id: string;
  name: string;
  category: string;
  color: string | null;
  cost: number | null;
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

function isWarningResponse(payload: unknown): payload is AddItemWarning {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as { warning?: unknown }).warning === true
  );
}

// The look (route 8) and the closet with usedAt (route 13) always load
// together: the slots need the look, the picker and the summary need the
// closet's wear history.
async function fetchLookData(eventId: string) {
  const [eventPayload, closetPayload] = await Promise.all([
    apiFetch<LookData>(`/api/events/${eventId}`),
    apiFetch<{ items: ClosetItem[] }>("/api/items"),
  ]);
  return { eventPayload, closetPayload };
}

const slotButtonClass = (selected: boolean) =>
  `flex w-full cursor-pointer items-center gap-2 rounded-full border-2 border-plum px-3 py-1.5 font-display text-sm leading-none transition-none select-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac ${
    selected
      ? "bg-hot-pink-deep text-white shadow-[3px_3px_0_0_var(--color-plum)]"
      : "bg-lilac text-plum shadow-[3px_3px_0_0_var(--color-plum)] hover:bg-soft-pink"
  }`;

type PickerButtonProps = {
  item: ClosetItem;
  state: PickerItemState;
  disabled: boolean;
  onPick: () => void;
};

function PickerButton({ item, state, disabled, onPick }: PickerButtonProps) {
  const blocked = state !== "available" || disabled;
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        disabled={blocked}
        className={`h-full w-full rounded-[14px] outline-none transition-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:cursor-not-allowed ${
          blocked ? "opacity-70" : "cursor-pointer"
        }`}
      >
        <ItemTradingCard
          size="small"
          name={item.name}
          category={item.category}
          photoFileName={item.photoFileName}
          usedAt={item.usedAt}
        />
        {state === "in-look" && (
          <span className="mt-1 inline-block rounded-full border-2 border-plum bg-hot-pink-deep px-2 py-0.5 text-xs leading-snug text-white">
            In this look
          </span>
        )}
        {state === "outfit-full" && (
          <span className="mt-1 inline-block rounded-full border-2 border-plum bg-white px-2 py-0.5 text-xs leading-snug text-plum">
            Remove the current outfit first
          </span>
        )}
      </button>
    </li>
  );
}

function LookBuilderView() {
  const params = useParams<{ weddingId: string; eventId: string }>();
  const { weddingId, eventId } = params;
  const [data, setData] = useState<LookData | null>(null);
  const [closet, setCloset] = useState<ClosetItem[] | null>(null);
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

  useEffect(() => {
    let cancelled = false;
    fetchLookData(eventId)
      .then(({ eventPayload, closetPayload }) => {
        if (cancelled) return;
        setData(eventPayload);
        setCloset(closetPayload.items);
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
  }, [eventId, reloadKey]);

  async function refreshLook() {
    const { eventPayload, closetPayload } = await fetchLookData(eventId);
    setData(eventPayload);
    setCloset(closetPayload.items);
  }

  async function addItem(itemId: string, confirm = false) {
    if (pending) return;
    setPending(true);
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
      setAnnouncement(
        `Added ${
          closet?.find((entry) => entry.id === itemId)?.name ?? "item"
        } to the look`,
      );
      await refreshLook();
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

  const header = (
    <header className="flex flex-col gap-1">
      <Link
        href={`/weddings/${weddingId}`}
        className="inline-flex items-center gap-1 self-start rounded font-display text-sm text-hot-pink-deep underline-offset-2 hover:underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac"
      >
        <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
        Back to {wedding.coupleNames}
      </Link>
      <h1 className="font-pixel text-4xl leading-none text-hot-pink">
        {event.name}
      </h1>
      <p className="text-sm text-rose">{wedding.coupleNames}</p>
      <p className="text-sm text-rose">
        {prettyDate(event.date)}
        {event.startTime !== null ? ` — ${prettyTime(event.startTime)}` : ""}
      </p>
      {event.dressCode !== null && (
        <p className="text-sm text-plum">Dress code: {event.dressCode}</p>
      )}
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
  const normalizedCircle = normalizeCircle(wedding.circle);
  const outfitUsedAt = outfit !== null
    ? closetById.get(outfit.id)?.usedAt ?? []
    : [];
  const pickerItems = closet.filter(
    (item) => item.category === selectedSlot,
  );

  function pickerItemState(item: ClosetItem): PickerItemState {
    if (inLookIds.has(item.id)) return "in-look";
    if (selectedSlot === "OUTFIT" && outfit !== null) return "outfit-full";
    return "available";
  }

  // Summary: pieces in the look, first wears (not worn at any other
  // event — every usedAt entry is this event, or there are none), and
  // repeats in this crowd (worn at another event of a wedding whose
  // circle matches this one after trim + lowercase).
  const firstWears = items.filter((item) => {
    const closetItem = closetById.get(item.id);
    return (
      closetItem !== undefined &&
      closetItem.usedAt.every((entry) => entry.eventId === event.id)
    );
  }).length;
  const repeats = items.filter((item) => {
    const closetItem = closetById.get(item.id);
    return (
      closetItem !== undefined &&
      closetItem.usedAt.some(
        (entry) =>
          entry.eventId !== event.id &&
          normalizeCircle(entry.circle) === normalizedCircle,
      )
    );
  }).length;

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {header}

      <Window title="The look">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-panel-border bg-panel p-3">
            {outfit !== null ? (
              <div className="w-[260px] max-w-full">
                <ItemTradingCard
                  size="large"
                  name={outfit.name}
                  category={outfit.category}
                  photoFileName={outfit.photoFileName}
                  usedAt={outfitUsedAt}
                />
              </div>
            ) : (
              <>
                <p className="text-center text-plum/70">No outfit yet</p>
                <PixelButton onClick={() => setSelectedSlot("OUTFIT")}>
                  Choose an outfit
                </PixelButton>
              </>
            )}
          </div>

          <div
            role="group"
            aria-label="Look slots by category"
            className="grid content-start gap-2"
          >
            {ITEM_CATEGORIES.map((category) => {
              const inSlot = items.filter(
                (item) => item.category === category,
              );
              return (
                <div
                  key={category}
                  className="rounded-xl border-2 border-panel-border bg-panel p-2"
                >
                  <button
                    type="button"
                    aria-pressed={selectedSlot === category}
                    aria-controls="look-picker"
                    onClick={() => setSelectedSlot(category)}
                    className={slotButtonClass(selectedSlot === category)}
                  >
                    <CategoryIcon
                      category={category}
                      className="h-4 w-4"
                      aria-hidden="true"
                    />
                    {categoryLabel(category)}
                    <span className="ml-auto">
                      {inSlot.length === 1 ? "1 piece" : `${inSlot.length} pieces`}
                    </span>
                  </button>
                  {inSlot.length === 0 ? (
                    <p className="px-1 pt-2 text-sm text-plum/70">
                      Nothing yet
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1.5 pt-2">
                      {inSlot.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 px-1"
                        >
                          <span className="min-w-0 break-words text-sm font-medium">
                            {item.name}
                          </span>
                          <PixelButton
                            variant="secondary"
                            onClick={() => removeItem(item)}
                            disabled={pending}
                          >
                            Remove
                          </PixelButton>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <ul
          aria-label="Look summary"
          className="mt-3 flex flex-wrap gap-2 border-t-2 border-panel-border pt-3 text-sm"
        >
          <li className="rounded-full border-2 border-plum bg-lilac px-2.5 py-0.5">
            {items.length}{" "}
            {items.length === 1 ? "piece" : "pieces"} in this look
          </li>
          <li className="rounded-full border-2 border-plum bg-lilac px-2.5 py-0.5">
            {firstWears} {firstWears === 1 ? "first wear" : "first wears"}
          </li>
          <li className="rounded-full border-2 border-plum bg-lilac px-2.5 py-0.5">
            {repeats} {repeats === 1 ? "repeat" : "repeats"} in this crowd
          </li>
        </ul>
      </Window>

      <Window
        title={`Pick from your closet: ${categoryLabel(selectedSlot).toLowerCase()}`}
      >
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
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {pickerItems.map((item) => (
                <PickerButton
                  key={item.id}
                  item={item}
                  state={pickerItemState(item)}
                  disabled={pending}
                  onPick={() => addItem(item.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </Window>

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
