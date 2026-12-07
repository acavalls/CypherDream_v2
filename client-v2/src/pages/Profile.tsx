import { Link } from "react-router-dom";
import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { usePermissions } from "@/hooks/usePermissions";
import { useChainClock } from "@/hooks/useChainClock";
import { usePaused } from "@/hooks/usePaused";
import AdminPanel from "@/components/admin/AdminPanel";
import WithdrawalCountdown from "@/components/timing/WithdrawalCountdown";
import BuyerDatasetList from "@/components/catalog/BuyerDatasetList";
import SellerSalesList from "@/components/catalog/SellerSalesList";
import OwnerFeesPanel from "@/components/catalog/OwnerFeesPanel";
import EmergencyPanel from "@/components/emergency/EmergencyPanel";
import { useBuyerDatasets } from "@/hooks/useBuyerDatasets";
import { useSellerSales } from "@/hooks/useSellerSales";
import { Button } from "@/components/ui/button";

// Profile with a SINGLE view per role (FR-011): with P24 the double
// admin+vendor role is impossible on-chain, so the accidental
// precedence of the legacy client (Profile.js:13-32, A-41) can no
// longer happen.

function ReadOnlyNotice({ message }: { message: string }) {
  return (
    <p role="alert" className="mt-4 text-sm text-destructive">
      {message}
    </p>
  );
}

function VendorView() {
  const session = useSession();
  const sales = useSellerSales(session.account);
  return (
    <div className="mt-4 space-y-2 text-sm">
      <p className="text-muted-foreground">
        Manage the datasets owned by this account and collect its sales.
      </p>
      <div className="flex gap-3">
        <Link className="underline" to="/vendor/publish">
          Publish dataset
        </Link>
        <Link className="underline" to="/vendor/datasets">
          My datasets
        </Link>
      </div>
      <h2 className="pt-4 text-sm font-semibold">Sales</h2>
      <SellerSalesList
        sales={sales.sales}
        loading={sales.loading}
        error={sales.error}
      />
    </div>
  );
}

function BuyerView() {
  const session = useSession();
  const pause = usePaused();
  const blocked = pause.state !== "active";
  const { requestVendorRole } = usePermissions();
  const purchases = useBuyerDatasets(session.account);
  return (
    <div className="mt-4 space-y-3">
      <p className="text-muted-foreground">
        Datasets purchased by this account. Delivery and recovery actions
        arrive in the next phase.
      </p>
      <BuyerDatasetList
        datasets={purchases.datasets}
        loading={purchases.loading}
        error={purchases.error}
      />
      {blocked ? (
        <p role="alert" className="text-sm text-destructive">
          {pause.state === "paused"
            ? "Market paused. Role requests are disabled."
            : "Market status unknown. Role requests are disabled."}
        </p>
      ) : null}
      <Button
        size="sm"
        variant="outline"
        disabled={requestVendorRole.isPending || blocked}
        onClick={() => requestVendorRole.mutate([])}
      >
        Request vendor status
      </Button>
      {requestVendorRole.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Request failed: {String(requestVendorRole.error)}
        </p>
      ) : null}
      {requestVendorRole.isSuccess ? (
        <p className="text-sm text-muted-foreground">
          Request sent: pending resolution by identity.
        </p>
      ) : null}
    </div>
  );
}

// S-08 (spec 013): preview of the 5-day custody countdown. The deal
// views that will feed real checkpoints arrive in S-03/S-05.
function CountdownPreview() {
  const clock = useChainClock();
  return (
    <div className="mt-6 rounded-lg border p-4">
      <h2 className="text-sm font-semibold">Custody countdown</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        5-day period (preview; deal views arrive in S-03/S-05).
      </p>
      <div className="mt-3">
        {clock.chainTime === undefined ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <WithdrawalCountdown checkpoint={clock.chainTime} />
        )}
      </div>
    </div>
  );
}

export default function Profile() {
  const session = useSession();
  const roles = useRoles();

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="font-display text-2xl font-bold uppercase tracking-[0.08em]">Profile</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {session.account
          ? `Connected as ${session.account}`
          : "Wallet session not active (read-only mode)."}
      </p>

      {session.state === "no-wallet" ||
      session.state === "permission-rejected" ||
      session.state === "wrong-network" ? (
        <ReadOnlyNotice message={session.message ?? "Wallet not connected."} />
      ) : null}

      {session.state === "connected" && roles.isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Reading roles…</p>
      ) : null}

      {session.state === "connected" && roles.isError ? (
        <ReadOnlyNotice
          message={`Could not read roles from the contract: ${String(roles.error)}`}
        />
      ) : null}

      {session.state === "connected" && roles.data ? (
        <div className="mt-6 space-y-6">
          {roles.data.owner ? <EmergencyPanel /> : null}
          {roles.data.role === "admin" ? (
            <div className="space-y-6">
              <AdminPanel />
              <OwnerFeesPanel canWithdraw={roles.data.owner} />
            </div>
          ) : roles.data.role === "vendor" ? (
            <VendorView />
          ) : (
            <BuyerView />
          )}
        </div>
      ) : null}

      {session.state === "connected" ? <CountdownPreview /> : null}
    </main>
  );
}
