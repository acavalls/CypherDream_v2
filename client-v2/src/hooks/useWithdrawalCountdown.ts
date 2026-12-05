import { useChainClock } from "@/hooks/useChainClock";
import {
  formatRemaining,
  isEmptyCheckpoint,
  isExpired,
  remainingSeconds,
} from "@/lib/time";

// Custody countdown (S-08, spec 013): live timer with the period read
// from the contract (5 days, P1/P1b), inclusive frontier (P11) and an
// explicit empty state for a missing custody (A-16).

export type CountdownState =
  | "loading"
  | "empty"
  | "remaining"
  | "expired"
  | "error";

export interface CountdownResult {
  state: CountdownState;
  label: string;
  remaining: number;
  error: unknown;
}

export function useWithdrawalCountdown(
  checkpoint: bigint | null | undefined
): CountdownResult {
  const clock = useChainClock();

  if (clock.error) {
    return {
      state: "error",
      label: "Could not read the chain clock",
      remaining: 0,
      error: clock.error,
    };
  }

  if (checkpoint === null || checkpoint === undefined) {
    return { state: "loading", label: "Loading…", remaining: 0, error: null };
  }

  if (isEmptyCheckpoint(checkpoint)) {
    return { state: "empty", label: "No custody", remaining: 0, error: null };
  }

  if (
    clock.isLoading ||
    clock.now === undefined ||
    clock.period === undefined
  ) {
    return { state: "loading", label: "Loading…", remaining: 0, error: null };
  }

  if (isExpired(checkpoint, clock.now, clock.period)) {
    return {
      state: "expired",
      label: "Withdrawal available",
      remaining: 0,
      error: null,
    };
  }

  const remaining = remainingSeconds(checkpoint, clock.now, clock.period);
  return {
    state: "remaining",
    label: formatRemaining(remaining),
    remaining,
    error: null,
  };
}
