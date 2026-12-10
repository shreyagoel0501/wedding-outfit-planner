"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./icons";

const FOCUSABLE_SELECTOR =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
const FIRST_INPUT_SELECTOR =
  "input:not([disabled]), select:not([disabled]), textarea:not([disabled])";
const FIRST_BUTTON_SELECTOR = "button:not([disabled])";

const dialogPortals = new Set<HTMLElement>();

// True while at least one dialog portal is attached; used by the nav
// number-key shortcuts to stay out of the way of open dialogs.
export function anyDialogOpen(): boolean {
  return dialogPortals.size > 0;
}

// Everything on the page except the dialog portals becomes inert while at
// least one dialog is open, so screen readers and Tab cannot reach it.
function updatePageInert() {
  for (const child of Array.from(document.body.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (dialogPortals.has(child)) {
      child.inert = false;
    } else {
      child.inert = dialogPortals.size > 0;
    }
  }
}

// The topmost dialog is the last portal attached to the body; when dialogs
// stack (ErrorDialog over a form), only the top one reacts to Escape/Tab.
function isTopmostDialog(node: HTMLElement | null): boolean {
  if (node === null || !document.body.contains(node)) return false;
  let top: HTMLElement | null = null;
  for (const child of Array.from(document.body.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (dialogPortals.has(child)) top = child;
  }
  return top === node;
}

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
  // Client-only portal target; dialogs are never rendered during SSR, so a
  // null node simply renders nothing on the server.
  const [portalNode] = useState<HTMLDivElement | null>(() =>
    typeof document === "undefined"
      ? null
      : document.createElement("div"),
  );

  useEffect(() => {
    if (!portalNode) return;
    document.body.appendChild(portalNode);
    dialogPortals.add(portalNode);
    updatePageInert();
    return () => {
      dialogPortals.delete(portalNode);
      updatePageInert();
      portalNode.remove();
    };
  }, [portalNode]);

  useEffect(() => {
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const box = boxRef.current;
    if (box) {
      const firstInput =
        box.querySelector<HTMLElement>(FIRST_INPUT_SELECTOR);
      const firstButton =
        box.querySelector<HTMLElement>(FIRST_BUTTON_SELECTOR);
      const target =
        role === "alertdialog"
          ? (firstButton ?? firstInput)
          : (firstInput ?? firstButton);
      target?.focus();
    }
    return () => {
      opener?.focus();
    };
  }, [role, portalNode]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isTopmostDialog(portalNode)) return;
      if (event.key === "Escape") {
        if (onClose) {
          event.preventDefault();
          onClose();
        }
        return;
      }
      if (event.key !== "Tab") return;
      const box = boxRef.current;
      if (!box) return;
      const focusable = Array.from(
        box.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !box.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, portalNode]);

  const content = (
    <div className="fixed inset-0 z-50 flex overflow-y-auto bg-ink/40 p-4">
      <div
        ref={boxRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedById}
        className={`m-auto flex max-h-full w-full max-w-sm flex-col overflow-hidden border-2 border-gold bg-panel shadow-[0_10px_40px_rgba(110,60,30,0.3)] [clip-path:polygon(10px_0,calc(100%-10px)_0,100%_10px,100%_calc(100%-10px),calc(100%-10px)_100%,10px_100%,0_calc(100%-10px),0_10px)] ${
          className ?? ""
        }`}
      >
        <span id={titleId} className="sr-only">
          {title}
        </span>
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-1 pt-4">
          <h2 className="font-pixel text-2xl uppercase leading-none tracking-wide text-gold-text">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-panel text-soft hover:bg-bg2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
            >
              <CloseIcon className="h-3 w-3" />
            </button>
          )}
        </header>
        <div className="min-h-0 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );

  return portalNode ? createPortal(content, portalNode) : null;
}
