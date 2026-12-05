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

const CATEGORY_META: Record<
  ItemCategory,
  { label: string; bgClass: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }
> = {
  OUTFIT: { label: "Outfit", bgClass: "bg-cat-outfit", Icon: HangerIcon },
  JEWELRY: { label: "Jewelry", bgClass: "bg-cat-jewelry", Icon: RingIcon },
  SHOES: { label: "Shoes", bgClass: "bg-cat-shoes", Icon: HeelIcon },
  BAG: { label: "Bag", bgClass: "bg-cat-bag", Icon: BagIcon },
  DUPATTA: { label: "Dupatta", bgClass: "bg-cat-dupatta", Icon: ScarfIcon },
  OTHER: { label: "Other", bgClass: "bg-cat-other", Icon: TagIcon },
};

export function CategoryBadge({ category }: { category: string }) {
  const meta = CATEGORY_META[category as ItemCategory] ?? CATEGORY_META.OTHER;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-plum px-2.5 py-0.5 text-sm leading-snug text-plum ${meta.bgClass}`}
    >
      <meta.Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
