import WithdrawalCountdown from "@/components/timing/WithdrawalCountdown";
import BuyerDownloadDialog from "@/components/catalog/BuyerDownloadDialog";
import { useAllowWithdrawal } from "@/hooks/useAllowWithdrawal";
import { usePaused } from "@/hooks/usePaused";
import { useRecovery } from "@/hooks/useRecovery";
import { useWithdrawalCountdown } from "@/hooks/useWithdrawalCountdown";
import { formatWeiToEth } from "@/lib/price";
import type { BuyerDataset } from "@/hooks/useBuyerDatasets";
import { Button } from "@/components/ui/button";

// S-03/S-05 buyer dataset list. Shows the purchased dataset, its price and
// its custody countdown; once the seller delivers the keys, the buyer can
// authorize the payment (US2) or recover the funds after the inclusive
// deadline (US3), and download and decrypt the real dataset (US4, A-19).

function BuyerDatasetRow({ dataset }: { dataset: BuyerDataset }) {
  const authorize = useAllowWithdrawal();
  const recovery = useRecovery();
  const pause = usePaused();
  const blocked = pause.state !== "active";
  const countdown = useWithdrawalCountdown(dataset.checkpoint);

  return (
    <li className="rounded-lg border p-4">
      <p className="break-all font-mono text-xs text-muted-foreground">
        {dataset.id}
      </p>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span>{formatWeiToEth(BigInt(dataset.priceWei))} ETH</span>
        <span className="text-muted-foreground">
          {dataset.delivered
            ? dataset.authorized
              ? "Authorized"
              : "Delivered — pending authorization"
            : "Pending delivery"}
        </span>
      </div>
      {!dataset.delivered ? (
        <div className="mt-2">
          <WithdrawalCountdown checkpoint={dataset.checkpoint} />
        </div>
      ) : null}

      {!dataset.delivered && countdown.state === "expired" ? (
        <div className="mt-3">
          {blocked ? (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {pause.state === "paused"
                ? "Market paused. Recovery is disabled."
                : "Market status unknown. Recovery is disabled."}
            </p>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            disabled={recovery.isPending || blocked}
            onClick={() =>
              recovery.mutate({
                id: dataset.id,
                owner: dataset.owner,
                checkpoint: dataset.checkpoint,
                delivered: dataset.delivered,
              })
            }
          >
            {recovery.isPending ? "Recovering…" : "Recover funds"}
          </Button>
        </div>
      ) : null}

      {recovery.isError ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Could not recover the funds: {String(recovery.error)}
        </p>
      ) : null}
      {recovery.isSuccess ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Funds recovered in full; the purchase was undone.
        </p>
      ) : null}

      {dataset.delivered ? (
        <BuyerDownloadDialog datasetId={dataset.id} />
      ) : null}

      {dataset.delivered && !dataset.authorized ? (
        <div className="mt-3">
          {blocked ? (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {pause.state === "paused"
                ? "Market paused. Authorization is disabled."
                : "Market status unknown. Authorization is disabled."}
            </p>
          ) : null}
          <Button
            size="sm"
            disabled={authorize.isPending || blocked}
            onClick={() =>
              authorize.mutate({ id: dataset.id, delivered: dataset.delivered })
            }
          >
            {authorize.isPending ? "Authorizing…" : "Allow withdrawal"}
          </Button>
        </div>
      ) : null}

      {authorize.isError ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Could not authorize the payment: {String(authorize.error)}
        </p>
      ) : null}
      {authorize.isSuccess ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Payment authorized. The seller can now collect the funds.
        </p>
      ) : null}
    </li>
  );
}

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
        <BuyerDatasetRow key={dataset.id} dataset={dataset} />
      ))}
    </ul>
  );
}
