import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BrowserProvider } from "ethers";
import { useSession } from "@/session";
import { useChainClock } from "@/hooks/useChainClock";
import { createContract } from "@/lib/contract";
import {
  decideSale,
  split95_5,
  type SaleDecision,
} from "@/lib/settlement";

// S-04 seller view: every deal the account sold, with its collectability
// through the two doors (buyer authorization or the inclusive deadline).
//
// Enumeration: getOwnerDatasetsHistory (all datasets the seller ever
// had) cross getOwnerTransactionsHistory (the buyers of each dataset).
// A recovered deal is removed from that history by the contract, so it
// disappears here too. A rejected deal is detected as "delivered
// checkpoint exists but password is no longer marked as sent": only
// rejectPassword clears that flag after a delivery (Marketplace.sol:285).

export interface SellerSale extends SaleDecision {
  id: string;
  owner: string;
  buyer: string;
  custodyWei: bigint;
  sellerWei: bigint;
  feeWei: bigint;
  checkpoint: bigint;
  period: bigint;
  delivered: boolean;
  authorized: boolean;
  closed: boolean;
  rejected: boolean;
}

interface RawSale {
  id: string;
  owner: string;
  buyer: string;
  custodyWei: bigint;
  checkpoint: bigint;
  period: bigint;
  delivered: boolean;
  authorized: boolean;
  closed: boolean;
  rejected: boolean;
  observedNow: bigint;
}

export function useSellerSales(account: string | null) {
  const session = useSession();
  const clock = useChainClock();

  const query = useQuery<RawSale[]>({
    queryKey: ["seller-sales", account],
    enabled:
      session.state === "connected" && !!account && !!session.provider,
    queryFn: async () => {
      const contract = createContract(session.provider as BrowserProvider);
      const owner = account as string;
      const [period, observedNow] = await Promise.all([
        contract.getWithdrawalPeriod(),
        contract.getTime(),
      ]);
      const history: string[] = (
        await contract.getOwnerDatasetsHistory(owner)
      ).map((id: string) => String(id));

      const rows: RawSale[] = [];
      for (const id of history) {
        const buyers: string[] = (
          await contract.getOwnerTransactionsHistory(id, owner)
        ).map((buyer: string) => String(buyer));
        for (const buyer of buyers) {
          const [custody, closed, passwordSent, authorized, checkpoint] =
            await Promise.all([
              contract.getTransactionBalance(id, buyer, owner),
              contract.getTransactionWithdrawStatus(id, buyer, owner),
              contract.getPasswordUploadStatus(buyer, id),
              contract.getWithdrawalStatus(buyer, id),
              contract.getWithdrawalCheckpointStartOwner(id, buyer, owner),
            ]);
          const delivered = Boolean(passwordSent);
          rows.push({
            id: String(id).toLowerCase(),
            owner,
            buyer: String(buyer),
            custodyWei: BigInt(custody),
            checkpoint: BigInt(checkpoint),
            period: BigInt(period),
            delivered,
            authorized: Boolean(authorized),
            closed: Boolean(closed),
            // Delivery sets the checkpoint and the password flag together;
            // only a rejection clears the flag afterwards (A-45/S-05).
            rejected: !delivered && BigInt(checkpoint) > 0n,
            observedNow: BigInt(observedNow),
          });
        }
      }
      return rows;
    },
    staleTime: 5_000,
  });

  const sales = useMemo<SellerSale[]>(() => {
    const now = clock.now ?? query.data?.[0]?.observedNow;
    if (now === undefined) return [];
    return (query.data ?? []).map((raw) => {
      const decision = decideSale(raw, now);
      const split = split95_5(raw.custodyWei);
      return { ...raw, ...split, ...decision } satisfies SellerSale;
    });
  }, [query.data, clock.now]);

  return {
    sales,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
