import { useState, type FormEvent } from "react";
import { usePaused } from "@/hooks/usePaused";
import { Button } from "@/components/ui/button";
import { formatWeiToEth, parseEthToWei } from "@/lib/price";

export interface PriceEditorProps {
  datasetId: string;
  currentPriceWei: string;
  busy: boolean;
  error?: string | null;
  onSave: (price: string) => void;
}

function toEth(priceWei: string): string {
  try {
    return formatWeiToEth(BigInt(priceWei));
  } catch {
    return "0";
  }
}

export default function PriceEditor({
  datasetId,
  currentPriceWei,
  busy,
  error,
  onSave,
}: PriceEditorProps) {
  const pause = usePaused();
  const blocked = pause.state !== "active";
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(() => toEth(currentPriceWei));
  const [localError, setLocalError] = useState<string | null>(null);

  function start() {
    setValue(toEth(currentPriceWei));
    setLocalError(null);
    setEditing(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      parseEthToWei(value);
      setLocalError(null);
      onSave(value.trim());
      setEditing(false);
    } catch (parseError) {
      setLocalError(
        parseError instanceof Error ? parseError.message : String(parseError)
      );
    }
  }

  if (!editing) {
    return (
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || blocked}
          onClick={start}
        >
          Edit price
        </Button>
        {blocked ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {pause.state === "paused"
              ? "Market paused. Price updates are disabled."
              : "Market status unknown. Price updates are disabled."}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={submit}
      aria-label={`Edit price for ${datasetId}`}
    >
      <input
        aria-label="New price in ETH"
        className="h-9 w-40 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <Button type="submit" size="sm" disabled={busy || blocked}>
        Save
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={() => setEditing(false)}
      >
        Cancel
      </Button>
      {localError ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {localError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
