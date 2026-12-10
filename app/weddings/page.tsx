"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { RingIcon } from "@/components/icons";
import { PixelButton } from "@/components/PixelButton";
import { WeddingBoardCard } from "@/components/WeddingBoardCard";
import { WeddingForm } from "@/components/WeddingForm";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import {
  boardPhotos,
  weddingEventLine,
  type WeddingSummary,
} from "@/lib/board";
import { todayString } from "@/lib/dates";

// The events come from each wedding's detail payload; only the names and
// the look photos are needed for the board tiles.
type BoardEvent = {
  id: string;
  name: string;
  items: Array<{ photoFileName: string | null }>;
};

type WeddingDetailPayload = {
  wedding: WeddingSummary;
  events: BoardEvent[];
};

const UNKNOWN_ERROR = "Something went wrong. Please try again.";

function deleteMessage(wedding: WeddingSummary): string {
  const eventCount = wedding.eventCount ?? 0;
  return `Delete ${wedding.coupleNames}'s wedding? This also deletes its ${eventCount} ${
    eventCount === 1 ? "event" : "events"
  } and their looks.`;
}

export default function WeddingsPage() {
  const [weddings, setWeddings] = useState<WeddingSummary[] | null>(null);
  const [details, setDetails] = useState<WeddingDetailPayload[]>([]);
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
    async function load() {
      try {
        const weddingsPayload = await apiFetch<{
          weddings: WeddingSummary[];
        }>("/api/weddings");
        // Each wedding's detail payload carries the events with the look
        // photos for the board collages.
        const detailsPayload = await Promise.all(
          weddingsPayload.weddings.map((wedding) =>
            apiFetch<WeddingDetailPayload>(`/api/weddings/${wedding.id}`),
          ),
        );
        if (cancelled) return;
        setToday(todayString());
        setWeddings(weddingsPayload.weddings);
        setDetails(detailsPayload);
        setLoadError(null);
      } catch (err) {
        if (cancelled) return;
        setLoadError(err instanceof ApiError ? err.message : UNKNOWN_ERROR);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = weddings === null && loadError === null;

  const detailById = new Map(
    details.map((detail) => [detail.wedding.id, detail]),
  );
  const upcoming = (weddings ?? []).filter(
    (wedding) => today === "" || wedding.endDate >= today,
  );
  const past = (weddings ?? []).filter(
    (wedding) => today !== "" && wedding.endDate < today,
  );
  const eventTotal = (weddings ?? []).reduce(
    (sum, wedding) => sum + (wedding.eventCount ?? 0),
    0,
  );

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
        err instanceof ApiError ? err.message : UNKNOWN_ERROR,
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function boardTile(wedding: WeddingSummary) {
    const events = detailById.get(wedding.id)?.events ?? [];
    return (
      <WeddingBoardCard
        key={wedding.id}
        href={`/weddings/${wedding.id}`}
        coupleNames={wedding.coupleNames}
        eventLine={weddingEventLine(
          events.map((event) => event.name),
          wedding.startDate,
        )}
        photoFileNames={boardPhotos(events)}
        past={today !== "" && wedding.endDate < today}
      >
        <button
          type="button"
          className="pillBtn"
          aria-label={`Edit ${wedding.coupleNames}'s wedding`}
          onClick={() => openEdit(wedding)}
        >
          Edit
        </button>
        <button
          type="button"
          className="pillBtn danger"
          aria-label={`Delete ${wedding.coupleNames}'s wedding`}
          onClick={() => setDeleteTarget(wedding)}
        >
          Delete
        </button>
      </WeddingBoardCard>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {actionError !== null && (
        <ErrorDialog
          message={actionError}
          onClose={() => setActionError(null)}
        />
      )}

      <header className="filterHead">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="disp text-[30px] leading-[1.05]">Your weddings</h1>
          <span className="note">
            {weddings?.length ?? 0}{" "}
            {(weddings?.length ?? 0) === 1 ? "wedding" : "weddings"} ·{" "}
            {eventTotal} {eventTotal === 1 ? "function" : "functions"}
          </span>
        </div>
        <PixelButton onClick={openAdd}>Add wedding</PixelButton>
      </header>

      {loading ? (
        <Window title="Your weddings">
          <p className="py-4 text-center">Loading your weddings...</p>
        </Window>
      ) : weddings === null ? (
        <Window title="Your weddings">
          <EmptyState
            icon={<RingIcon className="h-8 w-8" />}
            message={loadError ?? "Couldn't load your weddings."}
            action={
              <PixelButton onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </PixelButton>
            }
          />
        </Window>
      ) : weddings.length === 0 ? (
        <EmptyState
          icon={<RingIcon className="h-8 w-8" />}
          message="No weddings yet. Add the first one to start planning the season."
          action={<PixelButton onClick={openAdd}>Add wedding</PixelButton>}
        />
      ) : (
        <>
          <section className="flex flex-col">
            <div className="secHead flush">
              <h3 className="disp">Upcoming</h3>
              <span className="note">
                {upcoming.length}{" "}
                {upcoming.length === 1 ? "wedding" : "weddings"}
              </span>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<RingIcon className="h-8 w-8" />}
                message="No upcoming weddings. Add one to start planning."
                action={<PixelButton onClick={openAdd}>Add wedding</PixelButton>}
              />
            ) : (
              <div className="boards">
                {upcoming.map((wedding) => boardTile(wedding))}
              </div>
            )}
          </section>

          {past.length > 0 && (
            <section className="flex flex-col">
              <div className="secHead">
                <h3 className="disp">Past</h3>
                <span className="note">
                  {past.length} {past.length === 1 ? "wedding" : "weddings"}
                </span>
              </div>
              <div className="boards">{past.map((wedding) => boardTile(wedding))}</div>
            </section>
          )}
        </>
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
