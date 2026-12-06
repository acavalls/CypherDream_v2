import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useOwnerFees", () => ({ useOwnerFees: vi.fn() }));

import { useOwnerFees } from "@/hooks/useOwnerFees";
import OwnerFeesPanel from "./OwnerFeesPanel";

function feesHook(overrides: Record<string, unknown> = {}) {
  return {
    feesWei: 100_000_000_000_000_000n,
    balanceWei: 2_100_000_000_000_000_000n,
    loading: false,
    error: null,
    refetch: vi.fn(),
    withdraw: {
      mutate: vi.fn(),
      isPending: false,
      isError: false,
      isSuccess: false,
      error: null,
    },
    ...overrides,
  } as unknown as ReturnType<typeof useOwnerFees>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useOwnerFees).mockReturnValue(feesHook());
});

describe("OwnerFeesPanel (S-04, A-44)", () => {
  it("shows commissions apart from the total contract balance", () => {
    render(<OwnerFeesPanel canWithdraw={false} />);
    expect(screen.getByText("0.1 ETH")).toBeTruthy();
    expect(screen.getByText("2.1 ETH")).toBeTruthy();
    expect(
      screen.getByText(/contract balance \(commissions \+ open custody\)/i)
    ).toBeTruthy();
  });

  it("hides the withdraw button from non-owners", () => {
    render(<OwnerFeesPanel canWithdraw={false} />);
    expect(screen.queryByRole("button", { name: /withdraw commissions/i })).toBeNull();
  });

  it("lets the owner withdraw the accumulated commissions", () => {
    const mutate = vi.fn();
    vi.mocked(useOwnerFees).mockReturnValue(
      feesHook({
        withdraw: {
          mutate,
          isPending: false,
          isError: false,
          isSuccess: false,
          error: null,
        },
      })
    );
    render(<OwnerFeesPanel canWithdraw={true} />);
    fireEvent.click(
      screen.getByRole("button", { name: /withdraw commissions/i })
    );
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("shows a read error explicitly", () => {
    vi.mocked(useOwnerFees).mockReturnValue(
      feesHook({ error: new Error("RPC down") })
    );
    render(<OwnerFeesPanel canWithdraw={false} />);
    expect(screen.getByRole("alert").textContent).toMatch(/could not read fees/i);
  });

  it("shows a withdrawal error explicitly", () => {
    vi.mocked(useOwnerFees).mockReturnValue(
      feesHook({
        withdraw: {
          mutate: vi.fn(),
          isPending: false,
          isError: true,
          isSuccess: false,
          error: new Error("reverted"),
        },
      })
    );
    render(<OwnerFeesPanel canWithdraw={true} />);
    expect(screen.getByRole("alert").textContent).toMatch(/withdrawal failed/i);
  });

  it("confirms a successful withdrawal", () => {
    vi.mocked(useOwnerFees).mockReturnValue(
      feesHook({
        withdraw: {
          mutate: vi.fn(),
          isPending: false,
          isError: false,
          isSuccess: true,
          error: null,
        },
      })
    );
    render(<OwnerFeesPanel canWithdraw={true} />);
    expect(screen.getByText(/commissions withdrawn/i)).toBeTruthy();
  });
});
