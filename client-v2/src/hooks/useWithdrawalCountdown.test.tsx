import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWithdrawalCountdown } from "./useWithdrawalCountdown";

vi.mock("@/hooks/useChainClock", () => ({
  useChainClock: vi.fn(),
}));

import { useChainClock } from "@/hooks/useChainClock";

const mockedClock = vi.mocked(useChainClock);
const PERIOD = 432_000n;

function clock(now: bigint, overrides: Partial<ReturnType<typeof useChainClock>> = {}) {
  return {
    period: PERIOD,
    chainTime: 1_000n,
    now,
    isLoading: false,
    error: null,
    ...overrides,
  };
}

beforeEach(() => {
  mockedClock.mockReset();
});

describe("useWithdrawalCountdown", () => {
  it("shows the empty state for a missing custody (checkpoint 0)", () => {
    mockedClock.mockReturnValue(clock(1_000n));
    const { result } = renderHook(() => useWithdrawalCountdown(0n));
    expect(result.current.state).toBe("empty");
    expect(result.current.label).toBe("No custody");
  });

  it("shows loading while the chain clock is not available", () => {
    mockedClock.mockReturnValue(clock(1_000n, { now: undefined }));
    const { result } = renderHook(() => useWithdrawalCountdown(1_000n));
    expect(result.current.state).toBe("loading");
  });

  it("shows the 5-day countdown and it advances with the clock", () => {
    mockedClock.mockReturnValue(clock(1_000n));
    const first = renderHook(() => useWithdrawalCountdown(1_000n));
    expect(first.result.current.state).toBe("remaining");
    expect(first.result.current.label).toBe("5d 0h 0m 0s");

    mockedClock.mockReturnValue(clock(1_060n));
    const later = renderHook(() => useWithdrawalCountdown(1_000n));
    expect(later.result.current.label).toBe("4d 23h 59m 0s");
  });

  it("shows one second left just before the frontier", () => {
    mockedClock.mockReturnValue(clock(1_000n + PERIOD - 1n));
    const { result } = renderHook(() => useWithdrawalCountdown(1_000n));
    expect(result.current.state).toBe("remaining");
    expect(result.current.label).toBe("0d 0h 0m 1s");
  });

  it("is expired at the exact inclusive frontier", () => {
    mockedClock.mockReturnValue(clock(1_000n + PERIOD));
    const { result } = renderHook(() => useWithdrawalCountdown(1_000n));
    expect(result.current.state).toBe("expired");
    expect(result.current.label).toBe("Withdrawal available");
  });

  it("reports a clock read error", () => {
    mockedClock.mockReturnValue(
      clock(1_000n, { error: new Error("rpc down"), now: undefined })
    );
    const { result } = renderHook(() => useWithdrawalCountdown(1_000n));
    expect(result.current.state).toBe("error");
  });
});
