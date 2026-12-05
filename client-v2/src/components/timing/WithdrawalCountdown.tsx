import { useWithdrawalCountdown } from "@/hooks/useWithdrawalCountdown";

// Custody countdown (S-08, spec 013). UI text in English (constitution
// v2.2.0). The empty state is explicit: never a huge negative number
// (A-16).

export interface WithdrawalCountdownProps {
  checkpoint: bigint | null | undefined;
}

export default function WithdrawalCountdown({
  checkpoint,
}: WithdrawalCountdownProps) {
  const { state, label } = useWithdrawalCountdown(checkpoint);

  return (
    <div
      role="timer"
      aria-live="polite"
      data-state={state}
      className="rounded-md border px-3 py-2 text-sm"
    >
      {label}
    </div>
  );
}
