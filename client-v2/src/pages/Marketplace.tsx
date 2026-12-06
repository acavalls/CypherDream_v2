import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { normalizeDatasetId } from "@/lib/identifier";
import { Button } from "@/components/ui/button";

// Shell screen equivalent to Marketplace (App.js:81-87). The full searcher
// arrives in Phase 8 (S-06); S-03 adds the identifier entry point so a buyer
// can reach the dataset detail and purchase it.

export default function Marketplace() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);

  function open(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const id = normalizeDatasetId(identifier);
      setError(null);
      navigate(`/marketplace/${id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
      <p className="mt-4 text-muted-foreground">
        Search and catalog browsing arrive in Phase 8 (S-06). For now, open a
        dataset by its identifier to buy it.
      </p>

      <form className="mt-6 flex flex-col gap-3" onSubmit={open}>
        <label className="text-sm font-medium" htmlFor="dataset-id">
          Dataset identifier
        </label>
        <input
          id="dataset-id"
          className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
          placeholder="0x… (64 hex characters)"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
        />
        <div className="flex items-center gap-3">
          <Button type="submit">Open dataset</Button>
          <span className="text-xs text-muted-foreground">
            You can copy it from the seller&apos;s dataset list.
          </span>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </form>
    </main>
  );
}
