"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ITEM_CATEGORIES, categoryLabel } from "./CategoryBadge";
import { DialogModal } from "./DialogModal";
import { ErrorDialog } from "./ErrorDialog";
import { Field } from "./Field";
import type { ClosetItem } from "./ItemCard";
import { PhotoUploader } from "./PhotoUploader";
import { PixelButton } from "./PixelButton";
import { ApiError, apiFetch } from "@/lib/api";
import { validateItemInput } from "@/lib/validation";

type ItemFormValues = {
  name: string;
  category: string;
  color: string;
  cost: string;
  notes: string;
};

type ItemFormProps = {
  // Null opens the form empty (add); an item fills the fields (edit).
  item: ClosetItem | null;
  onClose: () => void;
  onSaved: (item: { id: string; category: string }) => void;
};

export function ItemForm({ item, onClose, onSaved }: ItemFormProps) {
  const [values, setValues] = useState<ItemFormValues>(() =>
    item
      ? {
          name: item.name,
          category: item.category,
          color: item.color ?? "",
          cost: item.cost === null ? "" : String(item.cost),
          notes: item.notes ?? "",
        }
      : {
          name: "",
          category: "OUTFIT",
          color: "",
          cost: "",
          notes: "",
        },
  );
  const [photoFileName, setPhotoFileName] = useState<string | null>(
    item?.photoFileName ?? null,
  );
  const [uploading, setUploading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // The category decides the look-builder slot rules, so it is locked while
  // any look still uses the item (the server enforces the same rule).
  const usedAtCount = item?.usedAt.length ?? 0;
  const categoryLocked = item !== null && usedAtCount > 0;

  // After client or server validation fails, move focus to the first
  // field with an error so keyboard and screen reader users land on it.
  useEffect(() => {
    if (Object.keys(fieldErrors).length === 0) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>(
      "[aria-invalid='true']",
    );
    firstInvalid?.focus();
  }, [fieldErrors]);

  function setField(field: keyof ItemFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;

    const trimmedCost = values.cost.trim();
    let cost: number | null = null;
    if (trimmedCost !== "") {
      cost = Number(trimmedCost);
      if (!Number.isFinite(cost)) {
        setFieldErrors({ cost: "Cost must be a number" });
        return;
      }
    }

    const body = {
      name: values.name.trim(),
      category: values.category,
      color: values.color.trim() === "" ? null : values.color.trim(),
      cost,
      notes: values.notes.trim() === "" ? null : values.notes.trim(),
      photoFileName,
    };
    const result = validateItemInput(body);
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      const payload = await apiFetch<{ item: { id: string; category: string } }>(
        item ? `/api/items/${item.id}` : "/api/items",
        {
          method: item ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      onSaved(payload.item);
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
        title={item ? "Edit item" : "Add item"}
        titleId={titleId}
        onClose={saving || uploading ? undefined : onClose}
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
                placeholder="Green silk saree"
                value={values.name}
                onChange={(e) => setField("name", e.target.value)}
              />
            )}
          </Field>
          <Field
            label="Category"
            error={fieldErrors.category}
            hint={
              categoryLocked
                ? usedAtCount === 1
                  ? "Used at 1 event. Remove it from that look to change its category."
                  : `Used at ${usedAtCount} events. Remove it from those looks to change its category.`
                : undefined
            }
          >
            {(aria) => (
              <select
                {...aria}
                value={values.category}
                disabled={categoryLocked}
                onChange={(e) => setField("category", e.target.value)}
              >
                {ITEM_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Color" error={fieldErrors.color}>
              {(aria) => (
                <input
                  {...aria}
                  type="text"
                  autoComplete="off"
                  placeholder="Green"
                  value={values.color}
                  onChange={(e) => setField("color", e.target.value)}
                />
              )}
            </Field>
            <Field label="Cost (USD)" error={fieldErrors.cost}>
              {(aria) => (
                <input
                  {...aria}
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="85"
                  value={values.cost}
                  onChange={(e) => setField("cost", e.target.value)}
                />
              )}
            </Field>
          </div>
          <Field label="Notes" error={fieldErrors.notes}>
            {(aria) => (
              <textarea
                {...aria}
                rows={2}
                placeholder="Dry clean only."
                value={values.notes}
                onChange={(e) => setField("notes", e.target.value)}
              />
            )}
          </Field>
          <PhotoUploader
            name={values.name}
            category={values.category}
            photoFileName={photoFileName}
            onPhotoChange={setPhotoFileName}
            onUploadingChange={setUploading}
            usedAt={item?.usedAt ?? []}
          />
          <div className="mt-1 flex justify-end gap-2">
            <PixelButton type="submit" disabled={saving || uploading}>
              {saving ? "Saving..." : "Save"}
            </PixelButton>
            <PixelButton
              variant="secondary"
              onClick={onClose}
              disabled={saving || uploading}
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
