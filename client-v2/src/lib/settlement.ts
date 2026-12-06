import { formatWeiToEth } from "@/lib/price";

// S-04 settlement helpers (A-10/A-44/A-45).
//
// Pure functions shared by the seller and owner views: decide whether a
// sale can be collected through each of the two doors of the contract
// (buyer authorization or the inclusive 5-day deadline) and split the
// custody exactly like the contract does (A-10: single truncation, the
// commission absorbs the rounding, no orphan wei).

export type SaleState =
  | "closed"
  | "rejected"
  | "pending"
  | "authorized"
  | "available"
  | "waiting";

export type SaleDoor = "authorization" | "time" | null;

export interface SaleTiming {
  custodyWei: bigint;
  checkpoint: bigint;
  period: bigint;
  delivered: boolean;
  authorized: boolean;
  closed: boolean;
  rejected: boolean;
}

export interface SaleDecision {
  state: SaleState;
  collectable: boolean;
  door: SaleDoor;
}

// Mirrors withdrawTransactionBalance (Marketplace.sol:369-377): the
// seller collects when the buyer authorized OR the deadline has passed,
// and the buyer authorization requires a prior delivery. The binding is
// also rejected-guarded. The deadline is INCLUSIVE (`>=`), as fixed in
// S-08 (RN-29/RN-47).
export function decideSale(
  sale: SaleTiming,
  now: bigint | number
): SaleDecision {
  if (sale.closed) {
    return { state: "closed", collectable: false, door: null };
  }
  if (sale.rejected) {
    return { state: "rejected", collectable: false, door: null };
  }
  if (!sale.delivered) {
    return { state: "pending", collectable: false, door: null };
  }
  if (sale.authorized) {
    return { state: "authorized", collectable: true, door: "authorization" };
  }
  if (BigInt(now) >= sale.checkpoint + sale.period) {
    return { state: "available", collectable: true, door: "time" };
  }
  return { state: "waiting", collectable: false, door: null };
}

const SALE_LABELS: Record<SaleState, string> = {
  closed: "Closed",
  rejected: "Rejected",
  pending: "Awaiting delivery",
  authorized: "Authorized by buyer",
  available: "Withdrawal available",
  waiting: "Waiting for the period",
};

export function saleLabel(state: SaleState): string {
  return SALE_LABELS[state];
}

export interface SettlementSplit {
  sellerWei: bigint;
  feeWei: bigint;
}

// A-10: seller = floor(custody * 95 / 100); fee = custody - seller.
// Invariant: sellerWei + feeWei === custodyWei (0 orphan wei).
export function split95_5(custodyWei: bigint): SettlementSplit {
  const sellerWei = (custodyWei * 95n) / 100n;
  return { sellerWei, feeWei: custodyWei - sellerWei };
}

export function formatSaleAmount(wei: bigint): string {
  return `${formatWeiToEth(wei)} ETH`;
}
