"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

type DialogModalProps = {
  title: string;
  role?: "dialog" | "alertdialog";
  titleId: string;
  describedById?: string;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
};

export function DialogModal({
  title,
  role = "dialog",
  titleId,
  describedById,
  onClose,
  children,
  className,
}: DialogModalProps) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!onClose) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const firstButton = boxRef.current?.querySelector<HTMLButtonElement>(
      "button:not([disabled])",
    );
    firstButton?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-plum/50 p-4">
      <div
        ref={boxRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedById}
        className={`w-full max-w-sm overflow-hidden rounded-2xl border-[3px] border-plum bg-window shadow-[4px_4px_0_0_var(--color-lilac-shadow)] ${
          className ?? ""
        }`}
      >
        <span id={titleId} className="sr-only">
          {title}
        </span>
        <header className="flex items-center justify-between gap-3 bg-hot-pink px-4 py-2">
          <h2 className="font-pixel text-[26px] leading-none text-white">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-white text-plum hover:bg-panel focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac"
            >
              <CloseIcon className="h-3 w-3" />
            </button>
          )}
        </header>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
