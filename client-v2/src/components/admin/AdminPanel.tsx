import { useState, FormEvent } from "react";
import { isAddress } from "ethers";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePermissions } from "@/hooks/usePermissions";
import { usePaused } from "@/hooks/usePaused";

// Administration panel (equivalent to the legacy Admin, Admin.js:120-217,
// with the BY IDENTITY operations of Phase 1, FR-002..FR-009):
//  - admin grant/revoke (inputs with address validation)
//  - vendor requests: approve/reject BY IDENTITY
//  - vendor removal with empty inventory
// No fees modal: fee collection is S-04 (Phase 5).
// Result messages are inline (no new dependencies).

function Notice({ text, kind }: { text: string; kind: "error" | "info" }) {
  return (
    <p
      role="alert"
      className={
        kind === "error"
          ? "mt-2 text-sm text-destructive"
          : "mt-2 text-sm text-muted-foreground"
      }
    >
      {text}
    </p>
  );
}

function AddressField({
  label,
  actionLabel,
  busy,
  onSubmit,
}: {
  label: string;
  actionLabel: string;
  busy: boolean;
  onSubmit: (address: string) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const address = value.trim();
    if (!isAddress(address)) {
      setError("Enter a valid address (0x…, 40 hex digits).");
      return;
    }
    setError(null);
    onSubmit(address);
  }

  return (
    <form onSubmit={submit}>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-2 flex gap-2">
        <input
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm placeholder:text-muted-foreground"
          placeholder="0x453439b…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={label}
        />
        <Button type="submit" disabled={busy}>
          {actionLabel}
        </Button>
      </div>
      {error ? <Notice text={error} kind="error" /> : null}
    </form>
  );
}

export default function AdminPanel() {
  const {
    pendingRequests,
    loading,
    approveRequest,
    rejectRequest,
    addAdmin,
    removeAdmin,
    removeVendor,
  } = usePermissions();

  const pause = usePaused();
  const blocked = pause.state !== "active";

  const busy =
    blocked ||
    approveRequest.isPending ||
    rejectRequest.isPending ||
    addAdmin.isPending ||
    removeAdmin.isPending ||
    removeVendor.isPending;

  return (
    <div className="space-y-4">
      {blocked ? (
        <p role="alert" className="text-sm text-destructive">
          {pause.state === "paused"
            ? "Market paused. Administration is disabled."
            : "Market status unknown. Administration is disabled."}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Vendor requests</CardTitle>
          <CardDescription>
            Approval and rejection by identity: each pending account appears
            at most once (P13, no duplicates, no zombies).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading requests…</p>
          ) : pendingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No pending requests.
            </p>
          ) : (
            <ul className="space-y-2">
              {pendingRequests.map((address) => (
                <li key={address} className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs">
                    {address}
                  </code>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => approveRequest.mutate([address])}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => rejectRequest.mutate([address])}
                  >
                    Reject
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {approveRequest.isError ? (
            <Notice
              text={`Approval failed: ${String(approveRequest.error)}`}
              kind="error"
            />
          ) : null}
          {rejectRequest.isError ? (
            <Notice
              text={`Rejection failed: ${String(rejectRequest.error)}`}
              kind="error"
            />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Administrators</CardTitle>
          <CardDescription>
            Any administrator can grant admin; only the owner can revoke it
            (RN-02/RN-03). A vendor cannot be granted admin (P24).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AddressField
            label="Grant admin"
            actionLabel="Grant"
            busy={busy}
            onSubmit={(d) => addAdmin.mutate([d])}
          />
          {addAdmin.isError ? (
            <Notice text={`Grant failed: ${String(addAdmin.error)}`} kind="error" />
          ) : null}
          <AddressField
            label="Revoke admin"
            actionLabel="Revoke"
            busy={busy}
            onSubmit={(d) => removeAdmin.mutate([d])}
          />
          {removeAdmin.isError ? (
            <Notice text={`Revoke failed: ${String(removeAdmin.error)}`} kind="error" />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Remove vendor</CardTitle>
          <CardDescription>
            Requires an empty inventory (RN-05): the operation reverts
            otherwise.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddressField
            label="Revoke vendor status"
            actionLabel="Remove"
            busy={busy}
            onSubmit={(d) => removeVendor.mutate([d])}
          />
          {removeVendor.isError ? (
            <Notice
              text={`Vendor removal failed: ${String(removeVendor.error)}`}
              kind="error"
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
