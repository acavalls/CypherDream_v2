import { useSession } from "@/session";
import { usePaused } from "@/hooks/usePaused";
import { usePurchaseDataset } from "@/hooks/usePurchaseDataset";
import { formatWeiToEth } from "@/lib/price";
import type { IndexedDataset } from "@/lib/catalog-api";
import type {
  ChainDatasetState,
  DatasetConsistency,
} from "@/lib/purchase";
import { Button } from "@/components/ui/button";

// S-03 purchase panel. Every rejection state is explicit; a failed purchase
// never leaves a fake success behind (A-04/A-06).

export interface PurchasePanelProps {
  id: string;
  index: IndexedDataset | null;
  chain: ChainDatasetState | null;
  consistency: DatasetConsistency | null;
  loading: boolean;
}

export default function PurchasePanel({
  id,
  index,
  chain,
  consistency,
  loading,
}: PurchasePanelProps) {
  const session = useSession();
  const pause = usePaused();
  const purchase = usePurchaseDataset();
  const blocked = pause.state !== "active";

  const priceWei = chain ? chain.priceWei : index ? BigInt(index.priceWei) : null;
  const priceLabel = priceWei === null ? null : formatWeiToEth(priceWei);

  if (!session.canWrite) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        {session.message ?? "Connect a wallet to buy this dataset."}
      </p>
    );
  }

  if (loading || !chain) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        Reading the dataset from the chain…
      </p>
    );
  }

  if (!chain.active) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        This dataset is no longer available.
      </p>
    );
  }

  if (consistency && !consistency.ok) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        {consistency.reason}
      </p>
    );
  }

  if (session.account && session.account.toLowerCase() === chain.owner.toLowerCase()) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        You already own this dataset.
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {blocked ? (
        <p role="alert" className="text-sm text-destructive">
          {pause.state === "paused"
            ? "Market paused. Purchases are disabled."
            : "Market status unknown. Purchases are disabled."}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button
          disabled={purchase.isPending || blocked}
          onClick={() =>
            purchase.mutate({ id, index, chain })
          }
        >
          {purchase.isPending
            ? "Confirm in your wallet…"
            : `Buy for ${priceLabel} ETH`}
        </Button>
        <span className="text-xs text-muted-foreground">
          The exact wei amount is taken from the verified dataset price.
        </span>
      </div>

      {purchase.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Purchase failed: {purchase.error.message}
        </p>
      ) : null}

      {purchase.isSuccess ? (
        <div className="space-y-1 text-sm">
          <p className="text-emerald-600">
            Purchase confirmed. The dataset is now in your profile.
          </p>
          {purchase.data.publicKeyError ? (
            <p role="alert" className="text-destructive">
              The purchase is valid, but your public key could not be
              registered ({purchase.data.publicKeyError}). You will not receive
              the password; you can recover the funds in the delivery phase.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
