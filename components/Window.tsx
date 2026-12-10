import type { ReactNode } from "react";
import { CloseIcon } from "./icons";

type WindowProps = {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
};

// A marble panel with a 1px gold border and a second thin gold line inset
// 6px inside it, like the framed posts in the design preview.
export function Window({ title, children, onClose, className }: WindowProps) {
  return (
    <section
      className={`rounded-2xl border border-gold bg-panel shadow-[0_8px_24px_rgba(110,60,30,0.10)] outline-1 outline-solid outline-gold -outline-offset-[6px] ${
        className ?? ""
      }`}
    >
      <header className="flex items-center justify-between gap-3 px-5 pb-1 pt-4">
        <h2 className="font-display text-2xl leading-tight text-ink">
          {title}
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-panel text-soft hover:bg-bg2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
          >
            <CloseIcon className="h-2.5 w-2.5" />
          </button>
        )}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}
