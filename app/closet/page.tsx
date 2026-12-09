"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CategoryIcon,
  ITEM_CATEGORIES,
  categoryLabel,
} from "@/components/CategoryBadge";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { ItemCard, type ClosetItem } from "@/components/ItemCard";
import { ItemForm } from "@/components/ItemForm";
import { ItemTradingCard } from "@/components/ItemTradingCard";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  HangerIcon,
} from "@/components/icons";
import { PixelButton } from "@/components/PixelButton";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/dates";

const TABS = [
  { value: "ALL", label: "All" },
  ...ITEM_CATEGORIES.map((category) => ({
    value: category,
    label: categoryLabel(category),
  })),
] as const;

const EMPTY_TAB_MESSAGE: Record<string, string> = {
  OUTFIT: "No outfits yet",
  JEWELRY: "No jewelry yet",
  SHOES: "No shoes yet",
  BAG: "No bags yet",
  DUPATTA: "No dupattas yet",
  OTHER: "No other items yet",
};

function tabId(value: string): string {
  return `closet-tab-${value}`;
}

const arrowButtonClass =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-lilac text-plum shadow-[3px_3px_0_0_var(--color-plum)] transition-none select-none active:translate-x-[3px] active:translate-y-[3px] active:shadow-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";

export default function ClosetPage() {
  const [items, setItems] = useState<ClosetItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [browseIndex, setBrowseIndex] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClosetItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClosetItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const browseRef = useRef<HTMLDivElement>(null);
  // Item to select in the browse view once the refreshed list arrives.
  const pendingSelectRef = useRef<string | null>(null);
  // Mirror of activeCategory for the fetch callback below (kept in sync by
  // selectTab and the callback itself).
  const activeCategoryRef = useRef<string>("ALL");

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ items: ClosetItem[] }>("/api/items")
      .then((payload) => {
        if (cancelled) return;
        setItems(payload.items);
        setLoadError(null);
        const selectId = pendingSelectRef.current;
        if (selectId !== null) {
          pendingSelectRef.current = null;
          const saved = payload.items.find((entry) => entry.id === selectId);
          // If the saved item is not on the current tab, show All so the
          // index below matches the visible list.
          if (saved && saved.category !== activeCategoryRef.current) {
            activeCategoryRef.current = "ALL";
            setActiveCategory("ALL");
          }
          const category = activeCategoryRef.current;
          const index = payload.items
            .filter(
              (entry) =>
                category === "ALL" || entry.category === category,
            )
            .findIndex((entry) => entry.id === selectId);
          if (index >= 0) {
            setBrowseIndex(index);
            requestAnimationFrame(() =>
              browseRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              }),
            );
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError
            ? err.message
            : "Something went wrong. Please try again.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filtered = useMemo(
    () =>
      (items ?? []).filter(
        (item) =>
          activeCategory === "ALL" || item.category === activeCategory,
      ),
    [items, activeCategory],
  );

  // The stored index is clamped at read time, so a shrinking list (a delete
  // or an edit that moved the item out of this tab) can never point outside.
  const clampedIndex = Math.min(
    browseIndex,
    Math.max(0, filtered.length - 1),
  );
  const current = filtered.length === 0 ? null : filtered[clampedIndex];

  // Where the current item is worn, grouped by wedding. usedAt is sorted
  // by date, so Map insertion order lists weddings by their first event.
  const weddingGroups: Array<{
    weddingId: string;
    coupleNames: string;
    events: { id: string; name: string; date: string }[];
  }> = [];
  for (const entry of current?.usedAt ?? []) {
    let group = weddingGroups.find((g) => g.weddingId === entry.weddingId);
    if (!group) {
      group = { weddingId: entry.weddingId, coupleNames: entry.coupleNames, events: [] };
      weddingGroups.push(group);
    }
    group.events.push({ id: entry.eventId, name: entry.eventName, date: entry.date });
  }

  function selectTab(value: string) {
    activeCategoryRef.current = value;
    setActiveCategory(value);
    setBrowseIndex(0);
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const currentIndex = TABS.findIndex((tab) => tab.value === activeCategory);
    let nextIndex: number;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else {
      nextIndex = TABS.length - 1;
    }
    const next = TABS[nextIndex];
    selectTab(next.value);
    document.getElementById(tabId(next.value))?.focus();
  }

  function goTo(index: number) {
    if (filtered.length === 0) return;
    setBrowseIndex(((index % filtered.length) + filtered.length) % filtered.length);
  }

  function handleBrowseKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    // Only when the browse area itself is focused, not a button inside it.
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(clampedIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(clampedIndex + 1);
    }
  }

  function browseToId(id: string) {
    const index = filtered.findIndex((entry) => entry.id === id);
    if (index < 0) return;
    setBrowseIndex(index);
    browseRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: ClosetItem) {
    setEditing(item);
    setFormOpen(true);
  }

  function handleSaved(item: { id: string; category: string }) {
    setFormOpen(false);
    setEditing(null);
    pendingSelectRef.current = item.id;
    setReloadKey((key) => key + 1);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      // After the delete, browse to a neighbor: the item that takes this
      // slot, or the previous one when the last item was removed.
      const index = filtered.findIndex((entry) => entry.id === deleteTarget.id);
      const neighbor = Math.max(0, Math.min(index, filtered.length - 2));
      await apiFetch(`/api/items/${deleteTarget.id}`, { method: "DELETE" });
      setBrowseIndex(neighbor);
      setDeleteTarget(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setDeleteTarget(null);
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  if (items === null && loadError === null) {
    return (
      <Window title="Your closet">
        <p className="py-4 text-center">Loading your closet...</p>
      </Window>
    );
  }

  if (loadError !== null) {
    return (
      <Window title="Your closet">
        <EmptyState
          icon={<HangerIcon className="h-8 w-8" />}
          message={loadError}
          action={
            <PixelButton onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </PixelButton>
          }
        />
      </Window>
    );
  }

  const closetEmpty = items !== null && items.length === 0;
  const tabEmpty = !closetEmpty && filtered.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Closet categories"
        className="flex flex-wrap gap-2"
      >
        {TABS.map((tab) => {
          const selected = activeCategory === tab.value;
          return (
            <button
              key={tab.value}
              id={tabId(tab.value)}
              role="tab"
              aria-selected={selected}
              aria-controls="closet-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(tab.value)}
              onKeyDown={handleTabKeyDown}
              className={`cursor-pointer rounded-full border-2 px-3 py-1 font-display text-sm leading-none transition-none select-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac ${
                selected
                  ? "border-plum bg-hot-pink-deep text-white shadow-[3px_3px_0_0_var(--color-plum)]"
                  : "border-plum bg-lilac text-plum shadow-[3px_3px_0_0_var(--color-plum)] hover:bg-soft-pink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id="closet-panel"
        role="tabpanel"
        aria-labelledby={tabId(activeCategory)}
        tabIndex={0}
        className="flex flex-col gap-4 outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac"
      >
        {closetEmpty ? (
          <Window title="Your closet">
            <EmptyState
              icon={<HangerIcon className="h-8 w-8" />}
              message="Your closet is empty. Add the first piece to start planning looks."
              action={<PixelButton onClick={openAdd}>Add item</PixelButton>}
            />
          </Window>
        ) : tabEmpty ? (
          <Window title="Your closet">
            <EmptyState
              icon={
                <CategoryIcon
                  category={activeCategory}
                  className="h-8 w-8"
                />
              }
              message={
                activeCategory === "ALL"
                  ? "No items yet"
                  : EMPTY_TAB_MESSAGE[activeCategory]
              }
            />
          </Window>
        ) : (
          <>
            <Window title="Browse">
              {current !== null && (
                <div
                  ref={browseRef}
                  role="group"
                  aria-label="Browse items with the arrow buttons or the left and right arrow keys"
                  tabIndex={0}
                  onKeyDown={handleBrowseKeyDown}
                  className="flex flex-col items-center rounded-xl px-1 py-2 outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac"
                >
                  <div className="flex w-full min-w-0 items-center justify-center gap-3">
                    <button
                      type="button"
                      aria-label="Previous item"
                      onClick={() => goTo(clampedIndex - 1)}
                      className={arrowButtonClass}
                    >
                      <ArrowLeftIcon className="h-5 w-5" />
                    </button>
                    <div className="flex min-w-0 w-[260px] max-w-full justify-center">
                      <ItemTradingCard
                        size="large"
                        name={current.name}
                        category={current.category}
                        photoFileName={current.photoFileName}
                        usedAt={current.usedAt}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label="Next item"
                      onClick={() => goTo(clampedIndex + 1)}
                      className={arrowButtonClass}
                    >
                      <ArrowRightIcon className="h-5 w-5" />
                    </button>
                  </div>
                  <div aria-live="polite" className="mt-3 text-center">
                    <h3 className="sr-only">{current.name}</h3>
                    <p className="font-display text-sm text-plum/70">
                      {clampedIndex + 1} of {filtered.length}
                    </p>
                  </div>
                  {current.color !== null && (
                    <p className="mt-2 text-center text-sm">
                      Color: {current.color}
                    </p>
                  )}
                  <div className="mt-2 w-full max-w-xs text-center">
                    {current.usedAt.length === 0 ? (
                      <p className="text-sm text-plum/70">Never worn</p>
                    ) : (
                      <ul className="space-y-2">
                        {weddingGroups.map((group) => (
                          <li key={group.weddingId}>
                            <p className="font-display text-sm text-plum">
                              {group.coupleNames}
                            </p>
                            <ul className="mt-0.5 space-y-0.5">
                              {group.events.map((event) => (
                                <li key={event.id} className="text-sm">
                                  {event.name}, {prettyDate(event.date)}
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <PixelButton
                      variant="secondary"
                      onClick={() => openEdit(current)}
                    >
                      Edit
                    </PixelButton>
                    <PixelButton
                      variant="secondary"
                      onClick={() => setDeleteTarget(current)}
                    >
                      Delete
                    </PixelButton>
                  </div>
                </div>
              )}
            </Window>

            <Window title="Your closet">
              <div className="mb-3 flex justify-end">
                <PixelButton onClick={openAdd}>Add item</PixelButton>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {filtered.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    selected={current?.id === item.id}
                    onSelect={() => browseToId(item.id)}
                  />
                ))}
              </ul>
            </Window>
          </>
        )}
      </div>

      {formOpen && (
        <ItemForm
          key={editing?.id ?? "add"}
          item={editing}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {deleteTarget !== null && (
        <ConfirmDialog
          message={`Delete the ${deleteTarget.name} from your closet?`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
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
