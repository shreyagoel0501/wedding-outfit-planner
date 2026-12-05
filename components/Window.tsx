import type { ReactNode } from "react";
import { CloseIcon } from "./icons";

type WindowProps = {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
};

export function Window({ title, children, onClose, className }: WindowProps) {
  return (
    <section
      className={`rounded-2xl border-[3px] border-plum bg-window shadow-[4px_4px_0_0_var(--color-lilac-shadow)] ${
        className ?? ""
      }`}
    >
      <header className="flex items-center justify-between gap-3 px-4 pb-1 pt-3">
        <h2 className="font-pixel text-[26px] leading-none text-hot-pink">
          {title}
        </h2>
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-hot-pink" />
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-lilac" />
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-white text-plum hover:bg-panel focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lilac"
            >
              <CloseIcon className="h-2.5 w-2.5" />
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full border-2 border-plum bg-white"
            />
          )}
        </div>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}
