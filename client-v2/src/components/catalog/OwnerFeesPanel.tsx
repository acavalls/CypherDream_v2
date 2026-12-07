import { useOwnerFees } from "@/hooks/useOwnerFees";
import { usePaused } from "@/hooks/usePaused";
import { formatWeiToEth } from "@/lib/price";
import { Button } from "@/components/ui/button";

// S-04 owner fees panel (A-44). Shows the commissions (getFees) apart
// from the total contract balance (getBalance, which still includes the
// open custody). Only the marketplace owner can withdraw them
// (ownerWithdrawal is onlyOwner); admins that are not the owner see the
// panel read-only.

export interface OwnerFeesPanelProps {
  canWithdraw: boolean;
}

export default function OwnerFeesPanel({ canWithdraw }: OwnerFeesPanelProps) {
  const fees = useOwnerFees();
  const pause = usePaused();
  const blocked = pause.state !== "active";

  return (
    <section className="rounded-lg border p-4">
      <h2 className="text-sm font-semibold">Marketplace commissions</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Commissions are read with getFees(); the contract balance also
        includes the custody of open deals.
      </p>

      {fees.loading ? (
        <p className="mt-3 text-sm text-muted-foreground">Reading fees…</p>
      ) : null}

      {fees.error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Could not read fees: {String(fees.error)}
        </p>
      ) : null}

      {!fees.loading && !fees.error ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-muted-foreground">Accumulated commissions</dt>
          <dd>{formatWeiToEth(fees.feesWei)} ETH</dd>
          <dt className="text-muted-foreground">
            Contract balance (commissions + open custody)
          </dt>
          <dd>{formatWeiToEth(fees.balanceWei)} ETH</dd>
        </dl>
      ) : null}

      {canWithdraw ? (
        <div className="mt-3">
          {blocked ? (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {pause.state === "paused"
                ? "Market paused. Withdrawals are disabled."
                : "Market status unknown. Withdrawals are disabled."}
            </p>
          ) : null}
          <Button
            size="sm"
            disabled={fees.withdraw.isPending || fees.loading || blocked}
            onClick={() => fees.withdraw.mutate()}
          >
            {fees.withdraw.isPending
              ? "Withdrawing…"
              : "Withdraw commissions"}
          </Button>
        </div>
      ) : null}

      {fees.withdraw.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Withdrawal failed: {String(fees.withdraw.error)}
        </p>
      ) : null}

      {fees.withdraw.isSuccess ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Commissions withdrawn.
        </p>
      ) : null}
    </section>
  );
}
