"use client";

import { useId, type ReactNode } from "react";

export type FieldAria = {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  className: string;
};

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: (aria: FieldAria) => ReactNode;
};

// Label + control + hint/error wrapper for the modal forms. The child gets
// the ids and classes it needs: the error and hint are linked through
// aria-describedby and the control is marked aria-invalid on error.
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint === undefined ? null : hintId, error === undefined ? null : errorId]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error === undefined ? undefined : true,
        "aria-describedby": describedBy,
        className: `w-full rounded-lg border bg-panel px-3 py-2 text-ink outline-none placeholder:text-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text ${
          error === undefined ? "border-soft" : "border-rani"
        }`,
      })}
      {error !== undefined && (
        <p id={errorId} className="text-sm text-rani">
          {error}
        </p>
      )}
      {hint !== undefined && (
        <p id={hintId} className="text-sm text-soft">
          {hint}
        </p>
      )}
    </div>
  );
}
