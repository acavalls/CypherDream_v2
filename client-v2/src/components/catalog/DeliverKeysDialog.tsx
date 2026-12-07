import { useState } from "react";
import { useDeliverKeys } from "@/hooks/useDeliverKeys";
import { usePaused } from "@/hooks/usePaused";
import { Button } from "@/components/ui/button";

// S-05 seller delivery dialog (FR-014, A-14). The seller re-enters the IV
// and the key; they are encrypted to the buyer's public key and stored
// on-chain. The plaintext secrets never leave this component and are not
// persisted. A delivered sale offers no second delivery (RN-24).

export interface DeliverKeysDialogProps {
  datasetId: string;
  buyer: string;
  delivered: boolean;
}

export default function DeliverKeysDialog({
  datasetId,
  buyer,
  delivered,
}: DeliverKeysDialogProps) {
  const deliver = useDeliverKeys();
  const pause = usePaused();
  const blocked = pause.state !== "active";
  const [open, setOpen] = useState(false);
  const [ivHex, setIvHex] = useState("");
  const [keyHex, setKeyHex] = useState("");

  if (delivered) {
    return (
      <p className="mt-2 text-xs text-muted-foreground">
        Keys already delivered.
      </p>
    );
  }

  if (!open) {
    return (
      <div>
        <Button
          size="sm"
          disabled={deliver.isPending || blocked}
          onClick={() => setOpen(true)}
        >
          Deliver keys
        </Button>
        {blocked ? (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {pause.state === "paused"
              ? "Market paused. Delivery is disabled."
              : "Market status unknown. Delivery is disabled."}
          </p>
        ) : null}
      </div>
    );
  }

  const canSend =
    !deliver.isPending &&
    !blocked &&
    ivHex.trim() !== "" &&
    keyHex.trim() !== "";

  return (
    <div
      role="dialog"
      aria-label="Deliver dataset keys"
      className="mt-2 rounded-md border p-3"
    >
      <p className="text-sm">
        Re-enter the dataset IV and key you saved when publishing. They are
        encrypted to the buyer and never stored in this browser.
      </p>
      <label className="mt-3 block text-xs text-muted-foreground" htmlFor="deliver-iv">
        IV (hex)
      </label>
      <input
        id="deliver-iv"
        type="password"
        autoComplete="off"
        spellCheck={false}
        className="mt-1 w-full rounded border px-2 py-1 font-mono text-xs"
        value={ivHex}
        onChange={(event) => setIvHex(event.target.value)}
      />
      <label className="mt-2 block text-xs text-muted-foreground" htmlFor="deliver-key">
        Key (hex)
      </label>
      <input
        id="deliver-key"
        type="password"
        autoComplete="off"
        spellCheck={false}
        className="mt-1 w-full rounded border px-2 py-1 font-mono text-xs"
        value={keyHex}
        onChange={(event) => setKeyHex(event.target.value)}
      />
      {blocked ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {pause.state === "paused"
            ? "Market paused. Delivery is disabled."
            : "Market status unknown. Delivery is disabled."}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={deliver.isPending}
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!canSend}
          onClick={() => deliver.mutate({ id: datasetId, buyer, ivHex, keyHex })}
        >
          {deliver.isPending ? "Sending…" : "Send delivery"}
        </Button>
      </div>
      {deliver.isError ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {String(deliver.error)}
        </p>
      ) : null}
      {deliver.isSuccess ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Keys delivered. The buyer can now decrypt the dataset.
        </p>
      ) : null}
    </div>
  );
}
