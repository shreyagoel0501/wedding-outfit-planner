"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SilkTile } from "./SilkTile";
import { FILLER_CATEGORIES } from "@/lib/board";

type WeddingBoardCardProps = {
  // The whole tile links to the wedding page; the optional children are
  // action pills rendered under the card (the home board passes none).
  href: string;
  coupleNames: string;
  // "Haldi, Sangeet · December" or "No functions planned".
  eventLine: string;
  // Up to three photo file names; gaps become silk-tile fillers.
  photoFileNames: string[];
  past?: boolean;
  children?: ReactNode;
};

// A wedding board tile: the 3-photo collage, the couple names with the
// PAST tag for past weddings, and the "events · month" line. Shared by
// the home board and the weddings list.
export function WeddingBoardCard({
  href,
  coupleNames,
  eventLine,
  photoFileNames,
  past = false,
  children,
}: WeddingBoardCardProps) {
  return (
    <div className="flex flex-col">
      <Link href={href} className="bd">
        <div className="cov">
          {photoFileNames.map((photo, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${photo}-${index}`}
              src={`/api/uploads/${photo}`}
              alt=""
              className={index === 0 ? "lead" : undefined}
            />
          ))}
          {Array.from(
            { length: Math.max(0, 3 - photoFileNames.length) },
            (_, index) => {
              const filler =
                FILLER_CATEGORIES[(photoFileNames.length + index) % 3];
              return (
                <SilkTile
                  key={`filler-${index}`}
                  category={filler}
                  fillContainer
                  className={
                    photoFileNames.length === 0 && index === 0
                      ? "lead"
                      : undefined
                  }
                />
              );
            },
          )}
        </div>
        <h4 className="disp">
          {coupleNames}
          {past && <span className="pastTag px">PAST</span>}
        </h4>
        <p>{eventLine}</p>
      </Link>
      {children && <div className="mt-2 flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
