"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { RingIcon } from "@/components/icons";
import { PixelButton } from "@/components/PixelButton";
import { WeddingCard, type WeddingSummary } from "@/components/WeddingCard";
import { WeddingForm } from "@/components/WeddingForm";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import { todayString } from "@/lib/dates";

function deleteMessage(wedding: WeddingSummary): string {
  const eventCount = wedding.eventCount ?? 0;
  return `Delete ${wedding.coupleNames}'s wedding? This also deletes its ${eventCount} ${
    eventCount === 1 ? "event" : "events"
  } and their looks.`;
}

export default function WeddingsPage() {
  const [weddings, setWeddings] = useState<WeddingSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [today, setToday] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WeddingSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WeddingSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ weddings: WeddingSummary[] }>("/api/weddings")
      .then((payload) => {
        if (cancelled) return;
        setToday(todayString());
        setWeddings(payload.weddings);
        setLoadError(null);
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

  const upcoming = (weddings ?? []).filter(
    (wedding) => today === "" || wedding.endDate >= today,
  );
  const past = (weddings ?? []).filter(
    (wedding) => today !== "" && wedding.endDate < today,
  );
  const loading = weddings === null && loadError === null;

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(wedding: WeddingSummary) {
    setEditing(wedding);
    setFormOpen(true);
  }

  function refresh() {
    setFormOpen(false);
    setEditing(null);
    setReloadKey((key) => key + 1);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/weddings/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {actionError !== null && (
        <ErrorDialog
          message={actionError}
          onClose={() => setActionError(null)}
        />
      )}

      <Window title="Your weddings">
        {loading ? (
          <p className="py-4 text-center">Loading your weddings...</p>
        ) : weddings === null ? (
          <EmptyState
            icon={<RingIcon className="h-8 w-8" />}
            message="Couldn't load your weddings."
            action={
              <PixelButton onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </PixelButton>
            }
          />
        ) : weddings.length === 0 ? (
          <EmptyState
            icon={<RingIcon className="h-8 w-8" />}
            message="No weddings yet. Add the first one to start planning the season."
            action={
              <PixelButton onClick={openAdd}>Add wedding</PixelButton>
            }
          />
        ) : (
          <>
            <div className="mb-3 flex justify-end">
              <PixelButton onClick={openAdd}>Add wedding</PixelButton>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<RingIcon className="h-8 w-8" />}
                message="No upcoming weddings. Add one to start planning."
                action={
                  <PixelButton onClick={openAdd}>Add wedding</PixelButton>
                }
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {upcoming.map((wedding) => (
                  <WeddingCard
                    key={wedding.id}
                    wedding={wedding}
                    onEdit={() => openEdit(wedding)}
                    onDelete={() => setDeleteTarget(wedding)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </Window>

      {past.length > 0 && (
        <Window title="Past weddings">
          <ul className="flex flex-col gap-2">
            {past.map((wedding) => (
              <WeddingCard
                key={wedding.id}
                wedding={wedding}
                faded
                onEdit={() => openEdit(wedding)}
                onDelete={() => setDeleteTarget(wedding)}
              />
            ))}
          </ul>
        </Window>
      )}

      {formOpen && (
        <WeddingForm
          key={editing?.id ?? "add"}
          wedding={editing}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSaved={refresh}
        />
      )}

      {deleteTarget !== null && (
        <ConfirmDialog
          message={deleteMessage(deleteTarget)}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
