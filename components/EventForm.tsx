"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DialogModal } from "./DialogModal";
import { ErrorDialog } from "./ErrorDialog";
import { Field } from "./Field";
import { PixelButton } from "./PixelButton";
import type { EventSummary } from "./EventCard";
import { ApiError, apiFetch } from "@/lib/api";
import { parseDateString } from "@/lib/dates";
import { validateEventInput } from "@/lib/validation";

type EventFormValues = {
  name: string;
  date: string;
  startTime: string;
  dressCode: string;
};

const EMPTY_VALUES: EventFormValues = {
  name: "",
  date: "",
  startTime: "",
  dressCode: "",
};

type EventFormProps = {
  weddingId: string;
  // The wedding's date range: the date input is bounded by it and event
  // dates are validated against it on the client before sending.
  weddingRange: { startDate: string; endDate: string };
  // Null opens the form empty (add); an event fills the fields (edit).
  event: EventSummary | null;
  onClose: () => void;
  onSaved: () => void;
};

export function EventForm({
  weddingId,
  weddingRange,
  event,
  onClose,
  onSaved,
}: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(() =>
    event
      ? {
          name: event.name,
          date: event.date,
          startTime: event.startTime ?? "",
          dressCode: event.dressCode ?? "",
        }
      : EMPTY_VALUES,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // After client or server validation fails, move focus to the first
  // field with an error so keyboard and screen reader users land on it.
  useEffect(() => {
    if (Object.keys(fieldErrors).length === 0) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>(
      "[aria-invalid='true']",
    );
    firstInvalid?.focus();
  }, [fieldErrors]);

  function setField<K extends keyof EventFormValues>(field: K, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (saving) return;
    const body = {
      name: values.name.trim(),
      date: values.date,
      startTime: values.startTime === "" ? null : values.startTime,
      dressCode: values.dressCode.trim() === "" ? null : values.dressCode.trim(),
    };
    const startDate = parseDateString(weddingRange.startDate);
    const endDate = parseDateString(weddingRange.endDate);
    const result = validateEventInput(
      body,
      startDate && endDate
        ? { weddingRange: { startDate, endDate } }
        : undefined,
    );
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await apiFetch(
        event ? `/api/events/${event.id}` : `/api/weddings/${weddingId}/events`,
        {
          method: event ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.fields) {
        setFieldErrors(err.fields);
      } else {
        setFormError(
          err instanceof ApiError
            ? err.message
            : "Something went wrong. Please try again.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <DialogModal
        title={event ? "Edit event" : "Add event"}
        titleId={titleId}
        onClose={saving ? undefined : onClose}
        className="max-w-md"
      >
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-3"
        >
          <Field label="Name" error={fieldErrors.name}>
            {(aria) => (
              <input
                {...aria}
                type="text"
                autoComplete="off"
                placeholder="Mehndi"
                value={values.name}
                onChange={(e) => setField("name", e.target.value)}
              />
            )}
          </Field>
          <Field label="Date" error={fieldErrors.date}>
            {(aria) => (
              <input
                {...aria}
                type="date"
                min={weddingRange.startDate}
                max={weddingRange.endDate}
                value={values.date}
                onChange={(e) => setField("date", e.target.value)}
              />
            )}
          </Field>
          <Field
            label="Start time"
            error={fieldErrors.startTime}
            hint="Optional, 24-hour."
          >
            {(aria) => (
              <input
                {...aria}
                type="time"
                value={values.startTime}
                onChange={(e) => setField("startTime", e.target.value)}
              />
            )}
          </Field>
          <Field label="Dress code" error={fieldErrors.dressCode}>
            {(aria) => (
              <input
                {...aria}
                type="text"
                autoComplete="off"
                placeholder="Traditional"
                value={values.dressCode}
                onChange={(e) => setField("dressCode", e.target.value)}
              />
            )}
          </Field>
          <div className="mt-1 flex justify-end gap-2">
            <PixelButton type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </PixelButton>
            <PixelButton
              variant="secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </PixelButton>
          </div>
        </form>
      </DialogModal>
      {formError !== null && (
        <ErrorDialog
          message={formError}
          onClose={() => setFormError(null)}
        />
      )}
    </>
  );
}
