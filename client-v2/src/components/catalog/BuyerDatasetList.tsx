import WithdrawalCountdown from "@/components/timing/WithdrawalCountdown";
import { formatWeiToEth } from "@/lib/price";
import type { BuyerDataset } from "@/hooks/useBuyerDatasets";

// S-03 buyer dataset list. Shows the purchased dataset, its price and the
// recovery countdown checkpoint set at the payment (RN-18/RN-19). Delivery,
// rejection and recovery actions arrive in S-05.

export interface BuyerDatasetListProps {
  datasets: BuyerDataset[];
  loading: boolean;
  error: unknown;
}

export default function BuyerDatasetList({
  datasets,
  loading,
  error,
}: BuyerDatasetListProps) {
  if (loading) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">Reading purchases…</p>
    );
  }

  if (error) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        Could not read purchases: {String(error)}
      </p>
    );
  }

  if (datasets.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        No purchases yet. Browse the marketplace and buy a dataset to see it
        here.
      </p>
    );
  }

  return (
    <ul className="mt-4 space-y-3">
      {datasets.map((dataset) => (
        <li key={dataset.id} className="rounded-lg border p-4">
          <p className="break-all font-mono text-xs text-muted-foreground">
            {dataset.id}
          </p>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span>{formatWeiToEth(BigInt(dataset.priceWei))} ETH</span>
            <span className="text-muted-foreground">
              {dataset.active ? "Pending delivery" : "Dataset retired"}
            </span>
          </div>
          <div className="mt-2">
            <WithdrawalCountdown checkpoint={dataset.checkpoint} />
          </div>
        </li>
      ))}
    </ul>
  );
}
