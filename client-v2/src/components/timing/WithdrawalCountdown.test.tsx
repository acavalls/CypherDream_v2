import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import WithdrawalCountdown from "./WithdrawalCountdown";

vi.mock("@/hooks/useWithdrawalCountdown", () => ({
  useWithdrawalCountdown: vi.fn(),
}));

import { useWithdrawalCountdown } from "@/hooks/useWithdrawalCountdown";

const mocked = vi.mocked(useWithdrawalCountdown);

describe("WithdrawalCountdown", () => {
  it("renders the remaining time in a live timer", () => {
    mocked.mockReturnValue({
      state: "remaining",
      label: "4d 23h 59m 59s",
      remaining: 431_999,
      error: null,
    });
    render(<WithdrawalCountdown checkpoint={1_000n} />);
    expect(screen.getByRole("timer").textContent).toBe("4d 23h 59m 59s");
    expect(screen.getByRole("timer").getAttribute("data-state")).toBe(
      "remaining"
    );
  });

  it("renders the explicit empty state when there is no custody", () => {
    mocked.mockReturnValue({
      state: "empty",
      label: "No custody",
      remaining: 0,
      error: null,
    });
    render(<WithdrawalCountdown checkpoint={0n} />);
    expect(screen.getByRole("timer").textContent).toBe("No custody");
  });

  it("renders the expired state at the inclusive frontier", () => {
    mocked.mockReturnValue({
      state: "expired",
      label: "Withdrawal available",
      remaining: 0,
      error: null,
    });
    render(<WithdrawalCountdown checkpoint={1_000n} />);
    expect(screen.getByRole("timer").textContent).toBe(
      "Withdrawal available"
    );
  });
});
