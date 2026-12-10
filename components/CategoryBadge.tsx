import type { ComponentType, SVGProps } from "react";
import {
  BagIcon,
  HangerIcon,
  HeelIcon,
  RingIcon,
  ScarfIcon,
  TagIcon,
} from "./icons";

export const ITEM_CATEGORIES = [
  "OUTFIT",
  "JEWELRY",
  "SHOES",
  "BAG",
  "DUPATTA",
  "OTHER",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

type CategoryMeta = {
  label: string;
  bgClass: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const CATEGORY_META: Record<ItemCategory, CategoryMeta> = {
  OUTFIT: {
    label: "Outfit",
    bgClass: "bg-cat-outfit",
    Icon: HangerIcon,
  },
  JEWELRY: {
    label: "Jewelry",
    bgClass: "bg-cat-jewelry",
    Icon: RingIcon,
  },
  SHOES: {
    label: "Shoes",
    bgClass: "bg-cat-shoes",
    Icon: HeelIcon,
  },
  BAG: {
    label: "Bag",
    bgClass: "bg-cat-bag",
    Icon: BagIcon,
  },
  DUPATTA: {
    label: "Dupatta",
    bgClass: "bg-cat-dupatta",
    Icon: ScarfIcon,
  },
  OTHER: {
    label: "Other",
    bgClass: "bg-cat-other",
    Icon: TagIcon,
  },
};

function metaFor(category: string): CategoryMeta {
  return CATEGORY_META[category as ItemCategory] ?? CATEGORY_META.OTHER;
}

// "OUTFIT" -> "Outfit", for tab labels and messages.
export function categoryLabel(category: string): string {
  return metaFor(category).label;
}

// The category icon as a standalone svg; extra props (x, y, width, height)
// let callers nest it inside another svg.
export function CategoryIcon({
  category,
  ...props
}: { category: string } & SVGProps<SVGSVGElement>) {
  const Icon = metaFor(category).Icon;
  return <Icon {...props} />;
}

type CategoryBadgeProps = {
  category: string;
  // Overrides the category label, e.g. an item's name on a look.
  label?: string;
  small?: boolean;
};

export function CategoryBadge({ category, label, small = false }: CategoryBadgeProps) {
  const meta = metaFor(category);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-line leading-snug text-ink ${meta.bgClass} ${
        small ? "px-2 py-0 text-xs" : "px-2.5 py-0.5 text-sm"
      }`}
    >
      <meta.Icon
        className={small ? "h-3 w-3" : "h-3.5 w-3.5"}
        aria-hidden="true"
      />
      {label ?? meta.label}
    </span>
  );
}
