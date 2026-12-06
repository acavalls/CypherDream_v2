import { useWithdrawSale } from "@/hooks/useWithdrawSale";
import type { SellerSale } from "@/hooks/useSellerSales";
import { formatSaleAmount, saleLabel } from "@/lib/settlement";
import WithdrawalCountdown from "@/components/timing/WithdrawalCountdown";
import { Button } from "@/components/ui/button";

// S-04 seller sales list. Each row is a sold deal with its state
// (pending, authorized, available, waiting, closed or rejected) and, when
// collectable through either door, the collection button. The 95/5 split
// is previewed with the same exact arithmetic as the contract (A-10).

export interface SellerSalesListProps {
  sales: SellerSale[];
  loading: boolean;
  error: unknown;
}

export default function SellerSalesList({
  sales,
  loading,
  error,
}: SellerSalesListProps) {
  const withdraw = useWithdrawSale();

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
          <li key={`${sale.id}-${sale.buyer}`} className="rounded-lg border p-4">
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
            {sale.state === "waiting" || sale.state === "available" ? (
              <div className="mt-2">
                <WithdrawalCountdown checkpoint={sale.checkpoint} />
              </div>
            ) : null}
            {sale.collectable ? (
              <div className="mt-3">
                <Button
                  size="sm"
                  disabled={withdraw.isPending}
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
          </li>
        ))}
      </ul>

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
    </div>
  );
}
