"use client";

import { useId, type CSSProperties } from "react";
import { categoryLabel } from "./CategoryBadge";

// Per-category gradient grounds and aspect ratios, so the masonry reads
// like a board of different fabrics rather than a grid of same-sized tiles.
const CATEGORY_STYLES: Record<string, { background: string; aspectRatio: string }> = {
  OUTFIT: { background: "linear-gradient(160deg,#F5DCE2,#D9A0B0)", aspectRatio: "3 / 4" },
  JEWELRY: {
    background: "linear-gradient(160deg,#E9C46A,#B07D1E 60%,#6E4A0E)",
    aspectRatio: "1 / 1",
  },
  SHOES: { background: "linear-gradient(160deg,#8C1C3A,#4E0C20)", aspectRatio: "1 / 0.8" },
  BAG: { background: "linear-gradient(160deg,#F07AA8,#B3245E)", aspectRatio: "1 / 1.1" },
  DUPATTA: {
    background:
      "radial-gradient(circle at 30% 30%,rgba(255,255,255,.5) 0 2px,transparent 3px) 0 0/18px 18px,linear-gradient(160deg,#2E9E7E,#0F4D3C)",
    aspectRatio: "1 / 1.25",
  },
  OTHER: { background: "linear-gradient(160deg,#F3DCC0,#C9A27E)", aspectRatio: "1 / 1" },
};

type SilkTileProps = {
  category: string;
  // Fill the parent box instead of using the category's own aspect ratio
  // (used by the wedding-board collage, where the grid sizes the cells).
  fillContainer?: boolean;
  className?: string;
  style?: CSSProperties;
};

// A colour tile for an item without a photo: a soft per-category gradient
// with the feTurbulence silk sheen on top and the category name in VT323.
export function SilkTile({ category, fillContainer = false, className = "", style }: SilkTileProps) {
  const filterId = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const meta = CATEGORY_STYLES[category] ?? CATEGORY_STYLES.OTHER;
  return (
    <div
      className={`relative overflow-hidden ${fillContainer ? "h-full w-full" : ""} ${className}`}
      style={{
        background: meta.background,
        ...(fillContainer ? {} : { aspectRatio: meta.aspectRatio }),
        ...style,
      }}
    >
      <svg aria-hidden="true" className="silk-texture" preserveAspectRatio="none">
        <defs>
          <filter id={filterId} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.006 0.04" numOctaves="2" seed="5" />
            <feDiffuseLighting lightingColor="#fff" surfaceScale="6">
              <feDistantLight azimuth="120" elevation="40" />
            </feDiffuseLighting>
          </filter>
        </defs>
        <rect width="100%" height="100%" filter={`url(#${filterId})`} />
      </svg>
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center font-pixel text-xl leading-none text-white/85"
      >
        {categoryLabel(category).toUpperCase()}
      </span>
    </div>
  );
}
