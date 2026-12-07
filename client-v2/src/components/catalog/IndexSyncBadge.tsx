import type { IndexSyncState } from "@/lib/outbox";
import { cn } from "@/lib/utils";

const LABELS: Record<IndexSyncState, string> = {
  synced: "Synced",
  pending: "Pending index",
  "needs-signature": "Needs signature",
  failed: "Failed",
  "not-sent": "Not sent",
  "not-indexed": "Not indexed",
};

const STYLES: Record<IndexSyncState, string> = {
  synced: "border-emerald-200 bg-emerald-50 text-emerald-700",
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  "needs-signature": "border-amber-200 bg-amber-50 text-amber-700",
  failed: "border-red-200 bg-red-50 text-red-700",
  "not-sent": "border-input bg-muted/40 text-muted-foreground",
  "not-indexed": "border-input bg-muted/40 text-muted-foreground",
};

export interface IndexSyncBadgeProps {
  state: IndexSyncState;
  message?: string;
}

export default function IndexSyncBadge({
  state,
  message,
}: IndexSyncBadgeProps) {
  return (
    <span
      role="status"
      data-state={state}
      title={message}
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        STYLES[state]
      )}
    >
      {LABELS[state]}
    </span>
  );
}
