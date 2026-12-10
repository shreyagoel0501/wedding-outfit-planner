import type { ButtonHTMLAttributes } from "react";

const BASE_CLASS =
  "inline-flex min-h-[44px] cursor-pointer select-none items-center justify-center gap-2 rounded-full px-[18px] py-[10px] text-[15px] font-semibold leading-none transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text disabled:cursor-not-allowed disabled:opacity-60";

const VARIANT_CLASSES = {
  primary:
    "border-0 bg-linear-to-b from-[#E6C27A] via-[#C9A04A] via-55% to-[#A9802E] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_3px_8px_rgba(110,60,30,0.2)]",
  secondary: "border border-line bg-transparent text-ink hover:bg-bg2",
  danger: "border-0 bg-rani text-white",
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
