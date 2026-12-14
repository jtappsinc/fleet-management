import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared empty state so every list in the console says "nothing here"
 * the same way: a soft icon tile, a one-line title, an optional hint
 * and an optional action (usually the same "Add …" button as the page
 * header). Purely presentational.
 */
export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
  className,
  compact = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed bg-card/60 text-center",
        compact ? "px-4 py-8" : "px-6 py-14",
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="h-6 w-6" />
      </div>
      <div className="text-sm font-semibold">{title}</div>
      {hint && <div className="mt-1 max-w-sm text-xs text-muted-foreground">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
