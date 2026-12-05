"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ErrorDialog } from "@/components/ErrorDialog";
import { HangerIcon, RingIcon, ScarfIcon, TagIcon } from "@/components/icons";
import { PixelButton, pixelButtonClass } from "@/components/PixelButton";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";

type Wedding = {
  id: string;
  coupleNames: string;
  city: string;
  startDate: string;
  endDate: string;
  eventCount?: number;
};

type Stats = {
  costPerWear: unknown[];
  mostWorn: unknown[];
  neverWorn: unknown[];
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function prettyDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) {
    return iso;
  }
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function StatTile({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: number | null;
  tone: "lilac" | "pink";
}) {
  return (
    <div
      className={`rounded-xl border-2 border-panel-border px-2 py-3 text-center ${
        tone === "lilac" ? "bg-lilac" : "bg-soft-pink"
      }`}
    >
      <span
        aria-hidden="true"
        className="mx-auto mb-1 flex h-6 w-6 items-center justify-center text-plum"
      >
        {icon}
      </span>
      <p className="font-pixel text-4xl leading-none text-hot-pink-deep">
        {value === null ? "-" : value}
      </p>
      <p className="mt-1 text-sm">{label}</p>
    </div>
  );
}

export default function HomePage() {
  const [weddings, setWeddings] = useState<Wedding[] | null>(null);
  const [itemCount, setItemCount] = useState<number | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [today, setToday] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<{ weddings: Wedding[] }>("/api/weddings"),
      apiFetch<{ items: unknown[] }>("/api/items"),
      apiFetch<Stats>("/api/stats"),
    ])
      .then(([weddingsPayload, itemsPayload, statsPayload]) => {
        if (cancelled) {
          return;
        }
        setToday(todayString());
        setWeddings(weddingsPayload.weddings);
        setItemCount(itemsPayload.items.length);
        setStats(statsPayload);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        setError(
          err instanceof ApiError
            ? err.message
            : "Something went wrong. Please try again.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const upcoming = (weddings ?? [])
    .filter((wedding) => today === "" || wedding.endDate >= today)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const eventTotal = (weddings ?? []).reduce(
    (sum, wedding) => sum + (wedding.eventCount ?? 0),
    0,
  );
  const neverWornCount = stats === null ? null : stats.neverWorn.length;
  const loading = weddings === null && error === null;

  return (
    <div className="flex flex-col gap-4">
      {error !== null && (
        <ErrorDialog message={error} onClose={() => setError(null)} />
      )}

      {loading ? (
        <Window title="Upcoming weddings">
          <p className="py-4 text-center">Loading your season...</p>
        </Window>
      ) : weddings === null ? (
        <Window title="Upcoming weddings">
          <EmptyState
            icon={<TagIcon className="h-8 w-8" />}
            message="Couldn't load your season."
            action={
              <PixelButton onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </PixelButton>
            }
          />
        </Window>
      ) : (
        <>
          <Window title="Upcoming weddings">
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<RingIcon className="h-8 w-8" />}
                message="No upcoming weddings yet. Add the first one to start planning."
                action={
                  <Link
                    href="/weddings"
                    className={pixelButtonClass("primary")}
                  >
                    Go to weddings
                  </Link>
                }
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {upcoming.map((wedding) => {
                  const eventCount = wedding.eventCount ?? 0;
                  return (
                    <li
                      key={wedding.id}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border-2 border-panel-border bg-panel px-3 py-2"
                    >
                      <div>
                        <p className="font-semibold">{wedding.coupleNames}</p>
                        <p className="text-sm text-rose">
                          {wedding.city} — {prettyDate(wedding.startDate)} to{" "}
                          {prettyDate(wedding.endDate)}
                        </p>
                      </div>
                      <span className="text-sm text-rose">
                        {eventCount} {eventCount === 1 ? "event" : "events"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Window>

          <Window title="Season at a glance">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                icon={<RingIcon className="h-6 w-6" />}
                label="Weddings"
                value={weddings.length}
                tone="lilac"
              />
              <StatTile
                icon={<ScarfIcon className="h-6 w-6" />}
                label="Events"
                value={eventTotal}
                tone="pink"
              />
              <StatTile
                icon={<HangerIcon className="h-6 w-6" />}
                label="Closet items"
                value={itemCount}
                tone="lilac"
              />
              <StatTile
                icon={<TagIcon className="h-6 w-6" />}
                label="Never worn"
                value={neverWornCount}
                tone="pink"
              />
            </dl>
          </Window>

          <Window title="Quick links">
            <div className="flex flex-wrap gap-3">
              <Link
                href="/weddings"
                className={pixelButtonClass("primary")}
              >
                <RingIcon className="h-4 w-4" aria-hidden="true" />
                Add a wedding
              </Link>
              <Link href="/closet" className={pixelButtonClass("secondary")}>
                <HangerIcon className="h-4 w-4" aria-hidden="true" />
                Add to closet
              </Link>
            </div>
          </Window>
        </>
      )}
    </div>
  );
}
