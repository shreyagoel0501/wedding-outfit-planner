"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DialogModal } from "./DialogModal";
import { ErrorDialog } from "./ErrorDialog";
import { Field } from "./Field";
import { PixelButton } from "./PixelButton";
import type { WeddingSummary } from "./WeddingCard";
import { ApiError, apiFetch } from "@/lib/api";
import { normalizeCircle } from "@/lib/circle";
import { validateWeddingInput } from "@/lib/validation";

type WeddingFormValues = {
  coupleNames: string;
  city: string;
  circle: string;
  startDate: string;
  endDate: string;
  notes: string;
};

const EMPTY_VALUES: WeddingFormValues = {
  coupleNames: "",
  city: "",
  circle: "",
  startDate: "",
  endDate: "",
  notes: "",
};

type WeddingFormProps = {
  // Null opens the form empty (add); a wedding fills the fields (edit).
  wedding: WeddingSummary | null;
  onClose: () => void;
  onSaved: () => void;
};

export function WeddingForm({ wedding, onClose, onSaved }: WeddingFormProps) {
  const [values, setValues] = useState<WeddingFormValues>(() =>
    wedding
      ? {
          coupleNames: wedding.coupleNames,
          city: wedding.city,
          circle: wedding.circle,
          startDate: wedding.startDate,
          endDate: wedding.endDate,
          notes: wedding.notes ?? "",
        }
      : EMPTY_VALUES,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [circleOptions, setCircleOptions] = useState<string[]>([]);
  const circleListId = useId();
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

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ weddings: Array<{ circle: string }> }>("/api/weddings")
      .then((payload) => {
        if (cancelled) return;
        const seen = new Set<string>();
        const options: string[] = [];
        for (const entry of payload.weddings) {
          const key = normalizeCircle(entry.circle);
          if (key.length === 0 || seen.has(key)) continue;
          seen.add(key);
          options.push(entry.circle.trim());
        }
        setCircleOptions(options);
      })
      .catch(() => {
        // The datalist is only a convenience; an empty one is fine.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function setField<K extends keyof WeddingFormValues>(
    field: K,
    value: string,
  ) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const body = {
      coupleNames: values.coupleNames.trim(),
      city: values.city.trim(),
      circle: values.circle.trim(),
      startDate: values.startDate,
      endDate: values.endDate,
      notes: values.notes.trim() === "" ? null : values.notes.trim(),
    };
    const result = validateWeddingInput(body);
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await apiFetch(
        wedding ? `/api/weddings/${wedding.id}` : "/api/weddings",
        {
          method: wedding ? "PATCH" : "POST",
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
        title={wedding ? "Edit wedding" : "Add wedding"}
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
          <Field label="Couple names" error={fieldErrors.coupleNames}>
            {(aria) => (
              <input
                {...aria}
                type="text"
                autoComplete="off"
                placeholder="Priya & Arjun"
                value={values.coupleNames}
                onChange={(e) => setField("coupleNames", e.target.value)}
              />
            )}
          </Field>
          <Field label="City" error={fieldErrors.city}>
            {(aria) => (
              <input
                {...aria}
                type="text"
                autoComplete="off"
                placeholder="San Jose"
                value={values.city}
                onChange={(e) => setField("city", e.target.value)}
              />
            )}
          </Field>
          <Field
            label="Circle"
            error={fieldErrors.circle}
            hint="Who will see you there? The repeat warning uses this."
          >
            {(aria) => (
              <>
                <input
                  {...aria}
                  type="text"
                  autoComplete="off"
                  list={circleListId}
                  placeholder="college friends"
                  value={values.circle}
                  onChange={(e) => setField("circle", e.target.value)}
                />
                <datalist id={circleListId}>
                  {circleOptions.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Start date" error={fieldErrors.startDate}>
              {(aria) => (
                <input
                  {...aria}
                  type="date"
                  value={values.startDate}
                  onChange={(e) => setField("startDate", e.target.value)}
                />
              )}
            </Field>
            <Field label="End date" error={fieldErrors.endDate}>
              {(aria) => (
                <input
                  {...aria}
                  type="date"
                  value={values.endDate}
                  onChange={(e) => setField("endDate", e.target.value)}
                />
              )}
            </Field>
          </div>
          <Field label="Notes" error={fieldErrors.notes}>
            {(aria) => (
              <textarea
                {...aria}
                rows={3}
                placeholder="Long weekend in the South Bay."
                value={values.notes}
                onChange={(e) => setField("notes", e.target.value)}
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
