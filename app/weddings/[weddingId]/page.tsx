"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { EventCard, type EventSummary } from "@/components/EventCard";
import { EventForm } from "@/components/EventForm";
import { HangerIcon, RingIcon } from "@/components/icons";
import { pixelButtonClass, PixelButton } from "@/components/PixelButton";
import { WeddingForm } from "@/components/WeddingForm";
import { Window } from "@/components/Window";
import type { WeddingSummary } from "@/components/WeddingCard";
import { ApiError, apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/dates";

type WeddingDetail = {
  wedding: WeddingSummary;
  events: EventSummary[];
};

function eventDeleteMessage(event: EventSummary): string {
  return `Delete the ${event.name}? Its look will be removed too. Your closet items stay.`;
}

function weddingDeleteMessage(wedding: WeddingSummary, eventCount: number): string {
  return `Delete ${wedding.coupleNames}'s wedding? This also deletes its ${eventCount} ${
    eventCount === 1 ? "event" : "events"
  } and their looks.`;
}

function WeddingDetailView() {
  const params = useParams<{ weddingId: string }>();
  const weddingId = params.weddingId;
  const router = useRouter();
  const [data, setData] = useState<WeddingDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventSummary | null>(null);
  const [weddingFormOpen, setWeddingFormOpen] = useState(false);
  const [deleteEventTarget, setDeleteEventTarget] =
    useState<EventSummary | null>(null);
  const [deleteWeddingOpen, setDeleteWeddingOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<WeddingDetail>(`/api/weddings/${weddingId}`)
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setNotFound(false);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : "Something went wrong. Please try again.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [weddingId, reloadKey]);

  function refresh() {
    setEventFormOpen(false);
    setEditingEvent(null);
    setReloadKey((key) => key + 1);
  }

  async function confirmDeleteEvent() {
    if (!deleteEventTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/events/${deleteEventTarget.id}`, {
        method: "DELETE",
      });
      setDeleteEventTarget(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
      setDeleteEventTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeleteWedding() {
    if (!data) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/weddings/${data.wedding.id}`, {
        method: "DELETE",
      });
      router.push("/weddings");
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
      setDeleteWeddingOpen(false);
      setDeleting(false);
    }
  }

  if (notFound) {
    return (
      <Window title="Wedding not found">
        <EmptyState
          icon={<RingIcon className="h-8 w-8" />}
          message="We couldn't find that wedding"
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
      <Window title="Wedding">
        <EmptyState
          icon={<RingIcon className="h-8 w-8" />}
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

  if (data === null) {
    return (
      <Window title="Wedding">
        <p className="py-4 text-center">Loading the wedding...</p>
      </Window>
    );
  }

  const { wedding, events } = data;

  return (
    <div className="flex flex-col gap-4">
      <Window title={wedding.coupleNames}>
        <p className="text-sm text-soft">
          {wedding.city} — {prettyDate(wedding.startDate)} to{" "}
          {prettyDate(wedding.endDate)}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-pixel text-lg leading-none text-soft">
            Circle
          </span>
          <span className="inline-flex items-center rounded-full border border-line bg-bg2 px-2.5 py-0.5 text-sm leading-snug text-ink">
            {wedding.circle}
          </span>
        </p>
        {wedding.notes !== null && (
          <p className="mt-2 text-sm text-ink">{wedding.notes}</p>
        )}
        <div className="mt-3 flex gap-2">
          <PixelButton
            variant="secondary"
            onClick={() => setWeddingFormOpen(true)}
          >
            Edit
          </PixelButton>
          <PixelButton
            variant="secondary"
            onClick={() => setDeleteWeddingOpen(true)}
          >
            Delete
          </PixelButton>
        </div>
      </Window>

      <Window title="Events">
        <div className="mb-3 flex justify-end">
          <PixelButton
            onClick={() => {
              setEditingEvent(null);
              setEventFormOpen(true);
            }}
          >
            Add event
          </PixelButton>
        </div>
        {events.length === 0 ? (
          <EmptyState
            icon={<HangerIcon className="h-8 w-8" />}
            message="No events yet. Add the first one to start planning looks."
            action={
              <PixelButton
                onClick={() => {
                  setEditingEvent(null);
                  setEventFormOpen(true);
                }}
              >
                Add event
              </PixelButton>
            }
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onEdit={() => {
                  setEditingEvent(event);
                  setEventFormOpen(true);
                }}
                onDelete={() => setDeleteEventTarget(event)}
              />
            ))}
          </ul>
        )}
      </Window>

      {weddingFormOpen && (
        <WeddingForm
          key={wedding.id}
          wedding={wedding}
          onClose={() => setWeddingFormOpen(false)}
          onSaved={() => {
            setWeddingFormOpen(false);
            setReloadKey((key) => key + 1);
          }}
        />
      )}

      {eventFormOpen && (
        <EventForm
          key={editingEvent?.id ?? "add"}
          weddingId={wedding.id}
          weddingRange={{
            startDate: wedding.startDate,
            endDate: wedding.endDate,
          }}
          event={editingEvent}
          onClose={() => {
            setEventFormOpen(false);
            setEditingEvent(null);
          }}
          onSaved={refresh}
        />
      )}

      {deleteEventTarget !== null && (
        <ConfirmDialog
          message={eventDeleteMessage(deleteEventTarget)}
          busy={deleting}
          onConfirm={confirmDeleteEvent}
          onCancel={() => setDeleteEventTarget(null)}
        />
      )}

      {deleteWeddingOpen && (
        <ConfirmDialog
          message={weddingDeleteMessage(wedding, events.length)}
          busy={deleting}
          onConfirm={confirmDeleteWedding}
          onCancel={() => setDeleteWeddingOpen(false)}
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

export default function WeddingDetailPage() {
  return (
    <Suspense
      fallback={
        <Window title="Wedding">
          <p className="py-4 text-center">Loading the wedding...</p>
        </Window>
      }
    >
      <WeddingDetailView />
    </Suspense>
  );
}
