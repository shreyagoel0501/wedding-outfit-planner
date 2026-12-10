import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: ReactNode;
  message: string;
  action?: ReactNode;
};

export function EmptyState({ icon, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <span
        aria-hidden="true"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-bg2 text-gold-text"
      >
        {icon}
      </span>
      <p className="max-w-xs">{message}</p>
      {action}
    </div>
  );
}
