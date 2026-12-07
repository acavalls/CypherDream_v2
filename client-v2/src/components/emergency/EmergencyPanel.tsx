import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePaused } from "@/hooks/usePaused";
import { useEmergency } from "@/hooks/useEmergency";

// S-09 (P11, FR-009; research R7): owner-only emergency card in /profile.
// Visibility is decided by the page (contract owner identity, not the
// admin role); the contract still enforces onlyOwner as the last line of
// defence.

export default function EmergencyPanel() {
  const paused = usePaused();
  const { pause, unpause } = useEmergency();

  const pending = pause.isPending || unpause.isPending;
  const unknown = paused.state === "unknown";

  const status = paused.isLoading
    ? "Reading…"
    : paused.state === "paused"
      ? "Paused"
      : paused.state === "active"
        ? "Active"
        : "Unknown";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Emergency</CardTitle>
        <CardDescription>
          Pause the market to freeze every mutation while keeping reads alive
          (RN-50). Only the contract owner can pause or unpause.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm">
          Status: <strong>{status}</strong>
        </p>

        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={pending || unknown || paused.state !== "active"}
            onClick={() => pause.mutate()}
          >
            {pause.isPending ? "Pausing…" : "Pause"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending || unknown || paused.state !== "paused"}
            onClick={() => unpause.mutate()}
          >
            {unpause.isPending ? "Unpausing…" : "Unpause"}
          </Button>
        </div>

        {unknown && !paused.isLoading ? (
          <p role="alert" className="text-sm text-destructive">
            The pause state could not be read; the controls stay disabled.
          </p>
        ) : null}

        {pause.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Pause failed: {String(pause.error)}
          </p>
        ) : null}
        {unpause.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Unpause failed: {String(unpause.error)}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
