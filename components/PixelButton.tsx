import type { ButtonHTMLAttributes } from "react";

const BASE_CLASS =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-plum px-4 py-2 font-display text-sm leading-none shadow-[3px_3px_0_0_var(--color-plum)] transition-none select-none active:translate-x-[3px] active:translate-y-[3px] active:shadow-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none disabled:translate-x-0 disabled:active:translate-x-0 disabled:active:translate-y-0";

const VARIANT_CLASSES = {
  primary: "bg-hot-pink-deep text-white",
  secondary: "bg-lilac text-plum",
} as const;

export type PixelButtonVariant = keyof typeof VARIANT_CLASSES;

export function pixelButtonClass(
  variant: PixelButtonVariant = "primary",
  className?: string,
): string {
  return [BASE_CLASS, VARIANT_CLASSES[variant], className]
    .filter(Boolean)
    .join(" ");
}

type PixelButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: PixelButtonVariant;
};

export function PixelButton({
  variant = "primary",
  type = "button",
  className,
  ...props
}: PixelButtonProps) {
  return (
    <button
      type={type}
      {...props}
      className={pixelButtonClass(variant, className)}
    />
  );
}
