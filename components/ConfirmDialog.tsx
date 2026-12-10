"use client";

import { useId } from "react";
import { DialogModal } from "./DialogModal";
import { PixelButton } from "./PixelButton";

type ConfirmDialogProps = {
  message: string;
  title?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  message,
  title = "Please confirm",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  return (
    <DialogModal
      title={title}
      titleId={titleId}
      describedById={messageId}
      onClose={busy ? undefined : onCancel}
    >
      <p id={messageId}>{message}</p>
      <div className="mt-4 flex justify-end gap-2">
        <PixelButton variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? "Working..." : "Confirm"}
        </PixelButton>
        <PixelButton variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </PixelButton>
      </div>
    </DialogModal>
  );
}
