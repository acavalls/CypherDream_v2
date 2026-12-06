import { describe, expect, it } from "vitest";
import {
  decideSale,
  formatSaleAmount,
  saleLabel,
  split95_5,
  type SaleTiming,
} from "./settlement";

// S-04: collectability through the two doors and the exact 95/5 split
// (A-10), including the inclusive deadline fixed in S-08 (RN-29/RN-47).

const PERIOD = 432_000n;
const DELIVERED_AT = 1000n;

function sale(overrides: Partial<SaleTiming> = {}): SaleTiming {
  return {
    custodyWei: 2_000_000_000_000_000_000n,
    checkpoint: DELIVERED_AT,
    period: PERIOD,
    delivered: true,
    authorized: false,
    closed: false,
    rejected: false,
    ...overrides,
  };
}

describe("decideSale", () => {
  it("treats a withdrawn sale as closed and not collectable", () => {
    expect(decideSale(sale({ closed: true }), DELIVERED_AT + PERIOD)).toEqual({
      state: "closed",
      collectable: false,
      door: null,
    });
  });

  it("treats a rejected sale as not collectable", () => {
    expect(
      decideSale(
        sale({ delivered: false, rejected: true }),
        DELIVERED_AT + PERIOD
      )
    ).toEqual({ state: "rejected", collectable: false, door: null });
  });

  it("keeps a non-delivered sale pending even past the period (reject guard)", () => {
    expect(
      decideSale(
        sale({ delivered: false, authorized: false }),
        DELIVERED_AT + PERIOD * 2n
      )
    ).toEqual({ state: "pending", collectable: false, door: null });
  });

  it("collects immediately through door 1 when the buyer authorized", () => {
    expect(decideSale(sale({ authorized: true }), DELIVERED_AT + 1n)).toEqual({
      state: "authorized",
      collectable: true,
      door: "authorization",
    });
  });

  it("prospers in the exact second of the deadline (inclusive)", () => {
    expect(
      decideSale(sale(), DELIVERED_AT + PERIOD)
    ).toEqual({ state: "available", collectable: true, door: "time" });
  });

  it("waits one second before the deadline", () => {
    expect(decideSale(sale(), DELIVERED_AT + PERIOD - 1n)).toEqual({
      state: "waiting",
      collectable: false,
      door: null,
    });
  });

  it("collects through door 2 after the deadline", () => {
    expect(
      decideSale(sale(), DELIVERED_AT + PERIOD + 10n)
    ).toEqual({ state: "available", collectable: true, door: "time" });
  });
});

describe("split95_5 (A-10)", () => {
  it.each([
    [99n, 94n, 5n],
    [19n, 18n, 1n],
    [20n, 19n, 1n],
    [21n, 19n, 2n],
    [1n, 0n, 1n],
    [101n, 95n, 6n],
  ])("splits %s wei into %s + %s with no orphan", (custody, seller, fee) => {
    const split = split95_5(custody);
    expect(split.sellerWei).toBe(seller);
    expect(split.feeWei).toBe(fee);
    expect(split.sellerWei + split.feeWei).toBe(custody);
  });

  it("keeps the classic 95/5 split for 2 ETH", () => {
    const split = split95_5(2_000_000_000_000_000_000n);
    expect(split.sellerWei).toBe(1_900_000_000_000_000_000n);
    expect(split.feeWei).toBe(100_000_000_000_000_000n);
  });
});

describe("labels and formatting", () => {
  it("labels every state", () => {
    expect(saleLabel("closed")).toBe("Closed");
    expect(saleLabel("rejected")).toBe("Rejected");
    expect(saleLabel("pending")).toBe("Awaiting delivery");
    expect(saleLabel("authorized")).toBe("Authorized by buyer");
    expect(saleLabel("available")).toBe("Withdrawal available");
    expect(saleLabel("waiting")).toBe("Waiting for the period");
  });

  it("formats an exact amount in ETH", () => {
    expect(formatSaleAmount(1_900_000_000_000_000_000n)).toBe("1.9 ETH");
    expect(formatSaleAmount(0n)).toBe("0 ETH");
  });
});
