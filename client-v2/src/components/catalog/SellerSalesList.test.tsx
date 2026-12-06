import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SellerSale } from "@/hooks/useSellerSales";

vi.mock("@/hooks/useWithdrawSale", () => ({ useWithdrawSale: vi.fn() }));
vi.mock("@/hooks/useDeliverKeys", () => ({ useDeliverKeys: vi.fn() }));
vi.mock("@/components/timing/WithdrawalCountdown", () => ({
  default: () => <div data-testid="countdown" />,
}));

import { useWithdrawSale } from "@/hooks/useWithdrawSale";
import { useDeliverKeys } from "@/hooks/useDeliverKeys";
import SellerSalesList from "./SellerSalesList";

const ID = `0x${"11".repeat(32)}`;
const OWNER = `0x${"ab".repeat(20)}`;
const BUYER = `0x${"cd".repeat(20)}`;

function sale(overrides: Partial<SellerSale> = {}): SellerSale {
  return {
    id: ID,
    owner: OWNER,
    buyer: BUYER,
    custodyWei: 2_000_000_000_000_000_000n,
    sellerWei: 1_900_000_000_000_000_000n,
    feeWei: 100_000_000_000_000_000n,
    checkpoint: 1000n,
    period: 432_000n,
    delivered: true,
    authorized: true,
    closed: false,
    rejected: false,
    state: "authorized",
    collectable: true,
    door: "authorization",
    ...overrides,
  };
}

function mutation(overrides: Record<string, unknown> = {}) {
  return {
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    ...overrides,
  } as unknown as ReturnType<typeof useWithdrawSale>;
}

function list(overrides: Partial<React.ComponentProps<typeof SellerSalesList>> = {}) {
  return (
    <SellerSalesList
      sales={[sale()]}
      loading={false}
      error={null}
      {...overrides}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useWithdrawSale).mockReturnValue(mutation());
  vi.mocked(useDeliverKeys).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
  } as unknown as ReturnType<typeof useDeliverKeys>);
});

describe("SellerSalesList (S-04)", () => {
  it("collects a sale when the buyer authorized it", () => {
    const mutate = vi.fn();
    vi.mocked(useWithdrawSale).mockReturnValue(mutation({ mutate }));
    render(list());
    expect(screen.getByText(/authorized by buyer/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /collect 1.9 eth/i }));
    expect(mutate).toHaveBeenCalledWith({ id: ID, buyer: BUYER });
  });

  it("offers the key delivery on a paid, undelivered sale (S-05)", () => {
    render(
      list({
        sales: [
          sale({
            delivered: false,
            authorized: false,
            state: "pending",
            collectable: false,
            door: null,
          }),
        ],
      })
    );
    expect(
      screen.getByRole("button", { name: "Deliver keys" })
    ).toBeTruthy();
  });

  it("previews the exact 95/5 split (A-10)", () => {
    render(list());
    expect(screen.getByText(/commission 0.1 eth/i)).toBeTruthy();
  });

  it("offers collection through the time door with a countdown", () => {
    render(
      list({
        sales: [
          sale({
            authorized: false,
            state: "available",
            collectable: true,
            door: "time",
          }),
        ],
      })
    );
    expect(screen.getByText(/withdrawal available/i)).toBeTruthy();
    expect(screen.getByTestId("countdown")).toBeTruthy();
    expect(screen.getByRole("button", { name: /collect 1.9 eth/i })).toBeTruthy();
  });

  it("cannot collect a closed sale", () => {
    render(
      list({
        sales: [
          sale({
            authorized: false,
            closed: true,
            state: "closed",
            collectable: false,
            door: null,
          }),
        ],
      })
    );
    expect(screen.getByText(/closed/i)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("cannot collect a rejected sale", () => {
    render(
      list({
        sales: [
          sale({
            authorized: false,
            delivered: false,
            rejected: true,
            state: "rejected",
            collectable: false,
            door: null,
          }),
        ],
      })
    );
    expect(screen.getByText(/rejected/i)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a read error explicitly", () => {
    render(list({ sales: [], error: new Error("RPC down") }));
    expect(screen.getByRole("alert").textContent).toMatch(/could not read sales/i);
  });

  it("shows a withdrawal error explicitly", () => {
    vi.mocked(useWithdrawSale).mockReturnValue(
      mutation({ isError: true, error: new Error("reverted") })
    );
    render(list());
    expect(screen.getByRole("alert").textContent).toMatch(/could not collect/i);
  });

  it("confirms a successful collection", () => {
    vi.mocked(useWithdrawSale).mockReturnValue(
      mutation({ isSuccess: true })
    );
    render(list());
    expect(screen.getByText(/sale collected/i)).toBeTruthy();
  });

  it("keeps the pending state on the clicked row only (A-57)", () => {
    const mutate = vi.fn();
    let call = 0;
    vi.mocked(useWithdrawSale).mockImplementation(() => {
      call += 1;
      return call === 1 ? mutation({ mutate, isPending: true }) : mutation({ mutate });
    });
    const second = sale({ id: `0x${"22".repeat(32)}` });

    render(list({ sales: [sale(), second] }));

    expect(screen.getAllByRole("button", { name: /collecting…/i })).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: /collect 1.9 eth/i })
    ).toHaveLength(1);
  });
});
