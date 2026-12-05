// Timing primitives for the modernized client (S-08, spec 013).
// A-16 fixed: live countdown and explicit empty state for a missing
// custody (checkpoint 0). The legacy client (04-cuenta-atras) stays
// frozen and is not reused here.

const SECONDS_PER_DAY = 86_400n;
const SECONDS_PER_HOUR = 3_600n;
const SECONDS_PER_MINUTE = 60n;

export function isEmptyCheckpoint(checkpoint: bigint | number): boolean {
  return BigInt(checkpoint) === 0n;
}

export function chainNow(
  chainTime: bigint | number,
  anchorLocal: number,
  localNow: number
): bigint {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((localNow - anchorLocal) / 1000)
  );
  return BigInt(chainTime) + BigInt(elapsedSeconds);
}

export function remainingSeconds(
  checkpoint: bigint | number,
  now: bigint | number,
  period: bigint | number
): number {
  const remaining = BigInt(checkpoint) + BigInt(period) - BigInt(now);
  return remaining > 0n ? Number(remaining) : 0;
}

export function isExpired(
  checkpoint: bigint | number,
  now: bigint | number,
  period: bigint | number
): boolean {
  if (isEmptyCheckpoint(checkpoint)) return false;
  return BigInt(now) >= BigInt(checkpoint) + BigInt(period);
}

export function formatRemaining(seconds: number): string {
  const total = BigInt(Math.max(0, Math.floor(seconds)));
  const days = total / SECONDS_PER_DAY;
  const hours = (total % SECONDS_PER_DAY) / SECONDS_PER_HOUR;
  const minutes = (total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE;
  const secs = total % SECONDS_PER_MINUTE;
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}
