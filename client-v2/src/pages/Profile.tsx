import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { usePermissions } from "@/hooks/usePermissions";
import AdminPanel from "@/components/admin/AdminPanel";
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
  return (
    <p className="mt-4 text-muted-foreground">
      Vendor view: catalog operations arrive in Phase 3 (S-02).
    </p>
  );
}

function BuyerView() {
  const { requestVendorRole } = usePermissions();
  return (
    <div className="mt-4 space-y-2">
      <p className="text-muted-foreground">
        Buyer view: purchase operations arrive in Phase 4 (S-03).
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={requestVendorRole.isPending}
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

export default function Profile() {
  const session = useSession();
  const roles = useRoles();

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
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
        roles.data.role === "admin" ? (
          <div className="mt-6">
            <AdminPanel />
          </div>
        ) : roles.data.role === "vendor" ? (
          <VendorView />
        ) : (
          <BuyerView />
        )
      ) : null}
    </main>
  );
}
