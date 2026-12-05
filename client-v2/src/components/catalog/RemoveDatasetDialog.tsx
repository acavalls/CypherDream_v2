import { useState } from "react";
import { Button } from "@/components/ui/button";

export interface RemoveDatasetDialogProps {
  datasetId: string;
  busy: boolean;
  error?: string | null;
  onConfirm: () => void;
}

export default function RemoveDatasetDialog({
  datasetId,
  busy,
  error,
  onConfirm,
}: RemoveDatasetDialogProps) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => setOpen(true)}
        >
          Remove
        </Button>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Confirm dataset removal"
      className="rounded-md border border-destructive/40 p-3"
    >
      <p className="text-sm">
        Remove <code className="break-all">{datasetId}</code>? It will no longer
        appear in the catalog; the identifier stays with you and you can
        republish it later.
      </p>
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={busy}
          onClick={() => {
            setOpen(false);
            onConfirm();
          }}
        >
          Confirm removal
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
