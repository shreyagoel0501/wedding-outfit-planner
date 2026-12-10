"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { PinCard } from "@/components/PinCard";
import { RingIcon, SparkleIcon, TagIcon } from "@/components/icons";
import { PixelButton, pixelButtonClass } from "@/components/PixelButton";
import { SilkTile } from "@/components/SilkTile";
import { Window } from "@/components/Window";
import { ApiError, apiFetch } from "@/lib/api";
import type { ClosetItem } from "@/lib/board";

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

// A square thumbnail: the photo, or the category's silk tile while there
// is none.
function ItemThumb({
  name,
  category,
  photoFileName,
}: {
  name: string;
  category: string;
  photoFileName: string | null;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      role="img"
      aria-label={name}
      className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-bg2"
    >
      {photoFileName !== null && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/uploads/${photoFileName}`}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <SilkTile category={category} fillContainer />
      )}
    </div>
  );
}

// One statsBox cell: the VT323 label and big Rozha One number are
// decoration; the screen reader gets the full sentence instead.
function StatCell({
  label,
  value,
  sentence,
}: {
  label: string;
  value: number;
  sentence: string;
}) {
  return (
    <div className="min-w-0">
      <div aria-hidden="true">
        <div className="px">{label}</div>
        <div className="v disp">{value}</div>
      </div>
      <p className="sr-only">{sentence}</p>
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
        <h1 className="disp text-[30px] leading-[1.05] text-ink">
          Season stats
        </h1>
        <p className="text-sm text-soft">
          Wears count every event an item is planned for, past and future.
        </p>
      </header>

      <div className="statsBox totals">
        <StatCell
          label="PIECES"
          value={items.length}
          sentence={`${items.length} ${
            items.length === 1 ? "piece" : "pieces"
          } in your closet`}
        />
        <StatCell
          label="PLANNED WEARS"
          value={totalPlannedWears}
          sentence={`${totalPlannedWears} total planned wears across the closet`}
        />
        <StatCell
          label="NEVER WORN"
          value={neverWorn.length}
          sentence={`${neverWorn.length} ${
            neverWorn.length === 1 ? "piece" : "pieces"
          } never worn`}
        />
      </div>

      <section className="flex flex-col">
        <div className="secHead">
          <h2 className="disp text-[26px] leading-tight">Most worn</h2>
          <span className="note">top five by planned wears</span>
        </div>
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
          <ol className="mt-3 flex flex-col gap-2">
            {mostWorn.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-line bg-panel px-3 py-2"
              >
                <span
                  aria-hidden="true"
                  className="w-9 shrink-0 text-center font-display text-4xl leading-none text-gold-text"
                >
                  {index + 1}
                </span>
                <ItemThumb
                  name={item.name}
                  category={item.category}
                  photoFileName={item.photoFileName}
                />
                <div className="min-w-0">
                  <p className="break-words font-medium leading-snug text-ink">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-sm text-soft">
                    {wearsLabel(item.plannedWears)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="flex flex-col">
        <div className="secHead">
          <h2 className="disp text-[26px] leading-tight">Never worn</h2>
          <span className="note">
            {neverWorn.length}{" "}
            {neverWorn.length === 1 ? "piece" : "pieces"}
          </span>
        </div>
        {neverWorn.length === 0 ? (
          <EmptyState
            icon={<SparkleIcon className="h-8 w-8" />}
            message="Every piece has a plan. Nice."
          />
        ) : (
          <>
            <p className="mt-3 text-sm text-soft">
              Plan these for an upcoming function so they get worn.
            </p>
            <div className="masonry">
              {neverWorn.map((item) => (
                <PinCard
                  key={item.id}
                  item={{
                    id: item.id,
                    name: item.name,
                    category: item.category,
                    color: item.color,
                    photoFileName: item.photoFileName,
                    notes: null,
                    usedAt: [],
                    plannedWears: item.plannedWears,
                  }}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
