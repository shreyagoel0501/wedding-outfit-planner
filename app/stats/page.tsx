"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { EmptyState } from "@/components/EmptyState";
import type { ClosetItem } from "@/components/ItemCard";
import { ItemTradingCard } from "@/components/ItemTradingCard";
import { DressForm } from "@/components/DressForm";
import {
  HangerIcon,
  RingIcon,
  SparkleIcon,
  TagIcon,
} from "@/components/icons";
import { PixelButton, pixelButtonClass } from "@/components/PixelButton";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";

type StatItem = {
  id: string;
  name: string;
  category: string;
  color: string | null;
  photoFileName: string | null;
  plannedWears: number;
};

type StatsPayload = {
  mostWorn: StatItem[];
  neverWorn: StatItem[];
};

const UNKNOWN_ERROR = "Something went wrong. Please try again.";

// The stats route and the closet always load together: the tiles need the
// closet's plannedWears and the sections need the stats lists.
async function fetchStatsData() {
  const [statsPayload, itemsPayload] = await Promise.all([
    apiFetch<StatsPayload>("/api/stats"),
    apiFetch<{ items: ClosetItem[] }>("/api/items"),
  ]);
  return { statsPayload, itemsPayload };
}

function wearsLabel(plannedWears: number): string {
  return `${plannedWears} ${
    plannedWears === 1 ? "planned wear" : "planned wears"
  }`;
}

const thumbClass =
  "flex aspect-[3/4] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-lg border-4 border-white bg-white shadow-[2px_2px_0_0_var(--color-lilac-shadow)]";

function ItemThumb({
  name,
  category,
  photoFileName,
}: {
  name: string;
  category: string;
  photoFileName: string | null;
}) {
  return (
    <div className={thumbClass}>
      {photoFileName !== null ? (
        // A plain img is intentional: the photos come from /api/uploads
        // at their natural size and are fitted with object-fit.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/uploads/${photoFileName}`}
          alt={name}
          loading="lazy"
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <DressForm category={category} size="small" />
      )}
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  tone: "lilac" | "pink";
}) {
  return (
    <div
      className={`min-w-0 rounded-xl border-2 border-panel-border px-2 py-3 text-center ${
        tone === "lilac" ? "bg-lilac" : "bg-soft-pink"
      }`}
    >
      <span
        aria-hidden="true"
        className="mx-auto mb-1 flex h-6 w-6 items-center justify-center text-plum"
      >
        {icon}
      </span>
      <p className="font-pixel text-3xl leading-none text-hot-pink-deep">
        {value}
      </p>
      <p className="mt-1 text-sm">{label}</p>
    </div>
  );
}

export default function StatsPage() {
  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [items, setItems] = useState<ClosetItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchStatsData()
      .then(({ statsPayload, itemsPayload }) => {
        if (cancelled) return;
        setStats(statsPayload);
        setItems(itemsPayload.items);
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

  if (stats === null && loadError === null) {
    return (
      <Window title="Season stats">
        <p className="py-4 text-center">Loading stats...</p>
      </Window>
    );
  }

  if (loadError !== null) {
    return (
      <Window title="Season stats">
        <EmptyState
          icon={<TagIcon className="h-8 w-8" />}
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

  if (stats === null || items === null) {
    return (
      <Window title="Season stats">
        <p className="py-4 text-center">Loading stats...</p>
      </Window>
    );
  }

  const { mostWorn, neverWorn } = stats;
  const totalPlannedWears = items.reduce(
    (sum, item) => sum + item.plannedWears,
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="font-pixel text-4xl leading-none text-hot-pink">
          Season stats
        </h1>
        <p className="text-sm text-rose">
          Wears count every event an item is planned for, past and future.
        </p>
      </header>

      <Window title="Totals">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <StatTile
            icon={<HangerIcon className="h-6 w-6" />}
            label="Pieces in your closet"
            value={items.length}
            tone="lilac"
          />
          <StatTile
            icon={<SparkleIcon className="h-6 w-6" />}
            label="Total planned wears"
            value={totalPlannedWears}
            tone="pink"
          />
          <StatTile
            icon={<TagIcon className="h-6 w-6" />}
            label="Never worn"
            value={neverWorn.length}
            tone="lilac"
          />
        </div>
      </Window>

      <Window title="Most worn">
        {mostWorn.length === 0 ? (
          <EmptyState
            icon={<RingIcon className="h-8 w-8" />}
            message="Nothing planned yet."
            action={
              <Link href="/weddings" className={pixelButtonClass("primary")}>
                Go to weddings
              </Link>
            }
          />
        ) : (
          <ol className="flex flex-col gap-2">
            {mostWorn.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border-2 border-panel-border bg-panel px-3 py-2"
              >
                <span
                  aria-hidden="true"
                  className="w-6 shrink-0 text-center font-pixel text-3xl leading-none text-hot-pink-deep"
                >
                  {index + 1}
                </span>
                <ItemThumb
                  name={item.name}
                  category={item.category}
                  photoFileName={item.photoFileName}
                />
                <div className="min-w-0">
                  <p className="break-words font-pixel text-2xl leading-tight text-plum">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-sm text-plum/70">
                    {wearsLabel(item.plannedWears)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Window>

      <Window title="Never worn">
        {neverWorn.length === 0 ? (
          <EmptyState
            icon={<SparkleIcon className="h-8 w-8" />}
            message="Every piece has a plan. Nice."
          />
        ) : (
          <>
            <p className="mb-3 text-sm text-rose">
              Plan these for an upcoming event so they get worn.
            </p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {neverWorn.map((item) => (
                <li key={item.id}>
                  <ItemTradingCard
                    size="small"
                    name={item.name}
                    category={item.category}
                    photoFileName={item.photoFileName}
                    usedAt={[]}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </Window>
    </div>
  );
}
