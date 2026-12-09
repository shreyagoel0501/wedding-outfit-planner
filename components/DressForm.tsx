"use client";

import { CategoryIcon, categoryFillColor } from "./CategoryBadge";

// A closed torso: sloped shoulders, a waist that nips in and flares into a
// skirt hem.
const TORSO_PATH =
  "M 92 36 C 80 38 70 44 68 56 C 70 80 76 96 83 108 " +
  "C 88 124 74 156 52 176 C 60 186 140 186 148 176 " +
  "C 126 156 112 124 117 108 C 124 96 130 80 132 56 " +
  "C 130 44 120 38 108 36 Q 100 41 92 36 Z";

type DressFormProps = {
  category: string;
  size: "large" | "small";
};

// The no-photo placeholder of an ItemTradingCard: a headless mannequin
// torso on a stand, filled with the category pastel and the category icon.
// Purely decorative — the card around it carries the text.
export function DressForm({ category, size }: DressFormProps) {
  return (
    <svg
      viewBox="0 0 200 254"
      aria-hidden="true"
      className={size === "large" ? "h-64 w-auto" : "h-24 w-auto"}
    >
      {/* Stand: thin pole and round base, behind the torso */}
      <rect
        x="96"
        y="170"
        width="8"
        height="66"
        rx="3"
        fill="var(--color-lilac)"
        stroke="var(--color-plum)"
        strokeWidth="2"
      />
      <ellipse
        cx="100"
        cy="238"
        rx="44"
        ry="11"
        fill="var(--color-lilac)"
        stroke="var(--color-plum)"
        strokeWidth="3"
      />

      {/* Neck post and knob */}
      <rect
        x="93"
        y="18"
        width="14"
        height="24"
        rx="4"
        fill="var(--color-lilac)"
        stroke="var(--color-plum)"
        strokeWidth="2"
      />
      <circle
        cx="100"
        cy="14"
        r="8"
        fill="var(--color-lilac)"
        stroke="var(--color-plum)"
        strokeWidth="3"
      />

      {/* Torso: pastel fill with the category icon in the middle */}
      <path d={TORSO_PATH} fill={categoryFillColor(category)} />
      <CategoryIcon
        category={category}
        x="78"
        y="86"
        width="44"
        height="44"
        className="text-plum"
      />

      <path
        d={TORSO_PATH}
        fill="none"
        stroke="var(--color-plum)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
