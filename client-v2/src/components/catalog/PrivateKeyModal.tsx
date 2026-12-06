import { useState } from "react";
import { Button } from "@/components/ui/button";

// Single private-key modal (S-05 US5, A-27). The legacy client duplicated
// this modal with two different conditions; here there is exactly one
// component and one condition (`open`). The private key is used only in
// memory to decrypt the delivery: it is never persisted (no localStorage
// or IndexedDB), never logged, and the field is cleared after submitting.

export interface PrivateKeyModalProps {
  open: boolean;
  busy?: boolean;
  error?: string | null;
  onSubmit: (privateKeyHex: string) => void;
  onCancel: () => void;
}

export default function PrivateKeyModal({
  open,
  busy = false,
  error = null,
  onSubmit,
  onCancel,
}: PrivateKeyModalProps) {
  const [privateKey, setPrivateKey] = useState("");

  if (!open) {
    return null;
  }

  const canSubmit = !busy && privateKey.trim() !== "";

  const submit = () => {
    if (!canSubmit) return;
    const value = privateKey;
    setPrivateKey("");
    onSubmit(value);
  };

  return (
    <div
      role="dialog"
      aria-label="Enter your private key"
      className="mt-2 rounded-md border p-3"
    >
      <p className="text-sm">
        Enter the private key of the wallet that bought this dataset. It is
        used only in memory to decrypt the delivery and is never stored.
      </p>
      <label
        className="mt-3 block text-xs text-muted-foreground"
        htmlFor="buyer-private-key"
      >
        Private key
      </label>
      <input
        id="buyer-private-key"
        type="password"
        autoComplete="off"
        spellCheck={false}
        className="mt-1 w-full rounded border px-2 py-1 font-mono text-xs"
        value={privateKey}
        onChange={(event) => setPrivateKey(event.target.value)}
      />
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setPrivateKey("");
            onCancel();
          }}
        >
          Cancel
        </Button>
        <Button size="sm" disabled={!canSubmit} onClick={submit}>
          {busy ? "Decrypting…" : "Decrypt and download"}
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
