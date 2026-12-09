"use client";

import { useRef, useState } from "react";
import type { ClosetItemUsedAt } from "./ItemCard";
import { ItemTradingCard } from "./ItemTradingCard";
import { Field } from "./Field";
import { PixelButton, pixelButtonClass } from "./PixelButton";
import { ApiError, apiFetch } from "@/lib/api";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

type PhotoUploaderProps = {
  name: string;
  category: string;
  photoFileName: string | null;
  onPhotoChange: (photoFileName: string | null) => void;
  onUploadingChange: (uploading: boolean) => void;
  // Where the item is worn, for the preview card.
  usedAt?: ClosetItemUsedAt[];
};

export function PhotoUploader({
  name,
  category,
  photoFileName,
  onPhotoChange,
  onUploadingChange,
  usedAt = [],
}: PhotoUploaderProps) {
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    // Reset so picking the same file again still fires change.
    event.target.value = "";
    if (!file) return;

    setError(null);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Photo must be a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError("Photo must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    onUploadingChange(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const payload = await apiFetch<{ photoFileName: string }>("/api/uploads", {
        method: "POST",
        body: formData,
      });
      onPhotoChange(payload.photoFileName);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  }

  return (
    <Field
      label="Photo"
      error={error ?? undefined}
      hint="Photos of the outfit from the front look best."
    >
      {(aria) => (
        <div className="flex flex-col gap-2">
          <label
            className={`${pixelButtonClass("secondary", "self-start focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-lilac")}`}
          >
            {uploading ? "Uploading..." : "Choose photo"}
            <input
              {...aria}
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading}
              onChange={handleChange}
            />
          </label>
          {photoFileName !== null && (
            <div className="flex items-center gap-3">
              <div className="w-28">
                <ItemTradingCard
                  size="small"
                  name={name === "" ? "New item" : name}
                  category={category}
                  photoFileName={photoFileName}
                  usedAt={usedAt}
                />
              </div>
              <PixelButton
                variant="secondary"
                onClick={() => onPhotoChange(null)}
                disabled={uploading}
              >
                Remove photo
              </PixelButton>
            </div>
          )}
        </div>
      )}
    </Field>
  );
}
