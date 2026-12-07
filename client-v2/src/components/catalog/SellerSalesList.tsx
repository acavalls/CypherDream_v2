import { useWithdrawSale } from "@/hooks/useWithdrawSale";
import { usePaused } from "@/hooks/usePaused";
import type { SellerSale } from "@/hooks/useSellerSales";
import { formatSaleAmount, saleLabel } from "@/lib/settlement";
import WithdrawalCountdown from "@/components/timing/WithdrawalCountdown";
import DeliverKeysDialog from "@/components/catalog/DeliverKeysDialog";
import { Button } from "@/components/ui/button";

// S-04 seller sales list. Each row is a sold deal with its state
// (pending, authorized, available, waiting, closed or rejected) and, when
// collectable through either door, the collection button. The 95/5 split
// is previewed with the same exact arithmetic as the contract (A-10).
//
// A-57: each row owns its own withdraw mutation so "Collecting…" (and the
// success/error notices) only show on the row the seller clicked, not on
// every collectable row.

export interface SellerSalesListProps {
  sales: SellerSale[];
  loading: boolean;
  error: unknown;
}

function SellerSaleRow({ sale }: { sale: SellerSale }) {
  const withdraw = useWithdrawSale();
  const pause = usePaused();
  const blocked = pause.state !== "active";

  return (
    <li className="rounded-lg border p-4">
      <p className="break-all font-mono text-xs text-muted-foreground">
        {sale.id}
      </p>
      <p className="break-all font-mono text-xs text-muted-foreground">
        Buyer: {sale.buyer}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>Amount: {formatSaleAmount(sale.custodyWei)}</span>
        <span className="text-muted-foreground">{saleLabel(sale.state)}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        You receive {formatSaleAmount(sale.sellerWei)} · commission{" "}
        {formatSaleAmount(sale.feeWei)}
      </p>
      {sale.state === "pending" ? (
        <div className="mt-3">
          <DeliverKeysDialog
            datasetId={sale.id}
            buyer={sale.buyer}
            delivered={false}
          />
        </div>
      ) : null}
      {sale.state === "waiting" || sale.state === "available" ? (
        <div className="mt-2">
          <WithdrawalCountdown checkpoint={sale.checkpoint} />
        </div>
      ) : null}
      {sale.collectable ? (
        <div className="mt-3">
          {blocked ? (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {pause.state === "paused"
                ? "Market paused. Collection is disabled."
                : "Market status unknown. Collection is disabled."}
            </p>
          ) : null}
          <Button
            size="sm"
            disabled={withdraw.isPending || blocked}
            onClick={() =>
              withdraw.mutate({ id: sale.id, buyer: sale.buyer })
            }
          >
            {withdraw.isPending
              ? "Collecting…"
              : `Collect ${formatSaleAmount(sale.sellerWei)}`}
          </Button>
        </div>
      ) : null}

      {withdraw.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Could not collect the sale: {String(withdraw.error)}
        </p>
      ) : null}

      {withdraw.isSuccess ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Sale collected. The contract transferred the seller share and kept
          the commission.
        </p>
      ) : null}
    </li>
  );
}

export default function SellerSalesList({
  sales,
  loading,
  error,
}: SellerSalesListProps) {
  if (loading) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">Reading sales…</p>
    );
  }

  if (error) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        Could not read sales: {String(error)}
      </p>
    );
  }

  if (sales.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        No sales yet. Deals where this account is the seller will appear here.
      </p>
    );
  }

  return (
    <div className="mt-4">
      <ul className="space-y-3">
        {sales.map((sale) => (
          <SellerSaleRow key={`${sale.id}-${sale.buyer}`} sale={sale} />
        ))}
      </ul>
    </div>
  );
}
