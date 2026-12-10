"use client";

import { useEffect, useId, useRef } from "react";
import { DialogModal } from "./DialogModal";
import { PixelButton } from "./PixelButton";
import { prettyDate } from "@/lib/dates";

export type RepeatConflict = {
  eventId: string;
  eventName: string;
  date: string;
  coupleNames: string;
  circle: string;
};

// "Worn at Priya & Arjun's Sangeet on Jun 12, 2026 (College Friends)".
export function conflictLabel(conflict: RepeatConflict): string {
  return `Worn at ${conflict.coupleNames}'s ${conflict.eventName} on ${prettyDate(conflict.date)} (${conflict.circle})`;
}

type RepeatWarningDialogProps = {
  message: string;
  conflicts: RepeatConflict[];
  // While the confirm request runs, both buttons and Escape are disabled.
  busy?: boolean;
  onPickAnother: () => void;
  onWearAnyway: () => void;
};

// The repeat warning for outfits: the server saved nothing and offers to
// wear it anyway (confirm: true) or pick another item. Built on the shared
// DialogModal; Escape and the header close both count as "Pick another".
export function RepeatWarningDialog({
  message,
  conflicts,
  busy = false,
  onPickAnother,
  onWearAnyway,
}: RepeatWarningDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const buttonsRef = useRef<HTMLDivElement>(null);

  // DialogModal puts initial focus on the header close button; the safe
  // choice here is "Pick another", so move focus after it mounts.
  useEffect(() => {
    buttonsRef.current?.querySelector("button")?.focus();
  }, []);

  return (
    <DialogModal
      title="Repeat warning"
      titleId={titleId}
      describedById={messageId}
      onClose={busy ? undefined : onPickAnother}
    >
      <p id={messageId}>{message}</p>
      {conflicts.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {conflicts.map((conflict) => (
            <li key={conflict.eventId}>{conflictLabel(conflict)}</li>
          ))}
        </ul>
      )}
      <div ref={buttonsRef} className="mt-4 flex justify-end gap-2">
        <PixelButton
          variant="secondary"
          onClick={onPickAnother}
          disabled={busy}
        >
          Pick another
        </PixelButton>
        <PixelButton variant="danger" onClick={onWearAnyway} disabled={busy}>
          {busy ? "Saving..." : "Wear anyway"}
        </PixelButton>
      </div>
    </DialogModal>
  );
}
