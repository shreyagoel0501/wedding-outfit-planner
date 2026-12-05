"use client";

import { useId, type ReactNode } from "react";
import { DialogModal } from "./DialogModal";
import { PixelButton } from "./PixelButton";

type ErrorDialogProps = {
  message: string;
  title?: string;
  details?: string[];
  onClose: () => void;
  children?: ReactNode;
};

export function ErrorDialog({
  message,
  title = "Error",
  details,
  onClose,
  children,
}: ErrorDialogProps) {
  const titleId = useId();
  const messageId = useId();
  return (
    <DialogModal
      title={title}
      role="alertdialog"
      titleId={titleId}
      describedById={messageId}
      onClose={onClose}
    >
      <p id={messageId}>{message}</p>
      {details && details.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex justify-end gap-2">
        {children ?? <PixelButton onClick={onClose}>OK</PixelButton>}
      </div>
    </DialogModal>
  );
}
