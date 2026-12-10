"use client";

import { useEffect, useState } from "react";
import {
  CategoryIcon,
  ITEM_CATEGORIES,
  categoryLabel,
} from "@/components/CategoryBadge";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { HangerIcon } from "@/components/icons";
import { ItemForm } from "@/components/ItemForm";
import { PinCard } from "@/components/PinCard";
import { PixelButton } from "@/components/PixelButton";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import type { ClosetItem } from "@/lib/board";

const TABS = [
  { value: "ALL", label: "All" },
  ...ITEM_CATEGORIES.map((category) => ({
    value: category,
    label: categoryLabel(category),
  })),
] as const;

const UNKNOWN_ERROR = "Something went wrong. Please try again.";

export default function ClosetPage() {
  const [items, setItems] = useState<ClosetItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClosetItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClosetItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ items: ClosetItem[] }>("/api/items")
      .then((payload) => {
        if (cancelled) return;
        setItems(payload.items);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError ? err.message : UNKNOWN_ERROR,
        );
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filtered = (items ?? []).filter(
    (item) => activeCategory === "ALL" || item.category === activeCategory,
  );

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: ClosetItem) {
    setEditing(item);
    setFormOpen(true);
  }

  function handleSaved() {
    setFormOpen(false);
    setEditing(null);
    setReloadKey((key) => key + 1);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/items/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setDeleteTarget(null);
      setActionError(err instanceof ApiError ? err.message : UNKNOWN_ERROR);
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
      <header className="filterHead">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="disp text-[30px] leading-[1.05]">Your closet</h1>
          <span className="note">
            {items?.length ?? 0} {(items?.length ?? 0) === 1 ? "piece" : "pieces"}
          </span>
        </div>
        <PixelButton onClick={openAdd}>Add item</PixelButton>
      </header>

      <div className="chips" role="group" aria-label="Filter by category">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className="chip"
            aria-pressed={activeCategory === tab.value}
            onClick={() => setActiveCategory(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {closetEmpty ? (
        <EmptyState
          icon={<HangerIcon className="h-8 w-8" />}
          message="Your closet is empty. Add the first piece to start planning looks."
          action={<PixelButton onClick={openAdd}>Add item</PixelButton>}
        />
      ) : tabEmpty ? (
        <EmptyState
          icon={
            <CategoryIcon category={activeCategory} className="h-8 w-8" />
          }
          message={`No ${categoryLabel(activeCategory).toLowerCase()} pieces yet.`}
        />
      ) : (
        <div className="masonry">
          {filtered.map((item) => (
            <PinCard key={item.id} item={item} onEdit={() => openEdit(item)}>
              <div className="pinActions">
                <button
                  type="button"
                  className="pillBtn"
                  aria-label={`Edit ${item.name}`}
                  onClick={() => openEdit(item)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="pillBtn danger"
                  aria-label={`Delete ${item.name}`}
                  onClick={() => setDeleteTarget(item)}
                >
                  Delete
                </button>
              </div>
            </PinCard>
          ))}
        </div>      )}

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
