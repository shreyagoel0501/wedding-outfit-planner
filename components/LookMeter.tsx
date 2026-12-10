"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { ClosetItem } from "@/lib/board";
import { normalizeCircle } from "@/lib/circle";

// Fired on the window after a piece is equipped anywhere in the app, so
// the meter can refetch without a shared provider.
export const EQUIP_REFRESH_EVENT = "weddingseason:equip";

type MeterWedding = { eventCount?: number };

type MeterData = {
  styled: number;
  total: number;
  repeats: number;
};

// The HUD readout: how many looks have an outfit (X of Y), plus the
// repeat count across each outfit's same-circle crowds. Hidden quietly
// while loading or on error; refetched on route changes and equips.
export function LookMeter() {
  const pathname = usePathname();
  const [data, setData] = useState<MeterData | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ weddings: MeterWedding[] }>("/api/weddings")
      .then(async (weddingsPayload) => {
        const itemsPayload = await apiFetch<{ items: ClosetItem[] }>("/api/items");
        return [weddingsPayload, itemsPayload] as const;
      })
      .then(([weddingsPayload, itemsPayload]) => {
        if (cancelled) return;
        const total = weddingsPayload.weddings.reduce(
          (sum, wedding) => sum + (wedding.eventCount ?? 0),
          0,
        );
        const outfitItems = itemsPayload.items.filter(
          (item) => item.category === "OUTFIT",
        );
        const styled = new Set(
          outfitItems.flatMap((item) => item.usedAt.map((entry) => entry.eventId)),
        ).size;
        // Per outfit, group its wears by normalized circle; every event
        // after the first in a group is one more repeat in that crowd.
        const repeats = outfitItems.reduce((sum, item) => {
          const crowds = new Map<string, number>();
          for (const entry of item.usedAt) {
            const key = normalizeCircle(entry.circle);
            crowds.set(key, (crowds.get(key) ?? 0) + 1);
          }
          for (const count of crowds.values()) {
            sum += count - 1;
          }
          return sum;
        }, 0);
        setData({ styled, total, repeats });
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, reloadKey]);

  useEffect(() => {
    function refresh() {
      setReloadKey((key) => key + 1);
    }
    window.addEventListener(EQUIP_REFRESH_EVENT, refresh);
    return () => window.removeEventListener(EQUIP_REFRESH_EVENT, refresh);
  }, []);

  if (data === null) return null;

  const percent = data.total === 0 ? 0 : Math.round((100 * data.styled) / data.total);
  return (
    <div className="meter">
      <span aria-hidden="true" className="px">
        LOOKS STYLED
      </span>
      <span
        role="img"
        aria-label={`${data.styled} of ${data.total} looks styled`}
        className="bar"
      >
        <i style={{ width: `${percent}%` }} />
      </span>
      <span>
        {data.styled}/{data.total}
      </span>
      <span className="streak">
        <b className={data.repeats === 0 ? "text-emerald" : "text-rani"}>
          {data.repeats}
        </b>{" "}
        {data.repeats === 1 ? "repeat" : "repeats"} in the same crowd
      </span>
    </div>
  );
}
