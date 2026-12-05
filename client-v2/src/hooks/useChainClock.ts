import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BrowserProvider } from "ethers";
import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { chainNow } from "@/lib/time";

// Chain-anchored clock (S-08, spec 013): read getTime() and
// getWithdrawalPeriod() ONCE, then advance locally. Reading the block
// time once avoids one wallet RPC per second and keeps the countdown
// aligned with the contract clock.

interface ChainClockData {
  period: bigint;
  chainTime: bigint;
  anchorLocal: number;
}

export interface ChainClock {
  period: bigint | undefined;
  chainTime: bigint | undefined;
  now: bigint | undefined;
  isLoading: boolean;
  error: unknown;
}

export function useChainClock(): ChainClock {
  const session = useSession();
  const query = useQuery<ChainClockData>({
    queryKey: ["chain-clock", session.account],
    queryFn: async () => {
      const contract = createContract(session.provider as BrowserProvider);
      const [period, chainTime] = await Promise.all([
        contract.getWithdrawalPeriod(),
        contract.getTime(),
      ]);
      return {
        period: BigInt(period),
        chainTime: BigInt(chainTime),
        anchorLocal: Date.now(),
      };
    },
    enabled: session.state === "connected" && session.account !== null,
    staleTime: Infinity,
    retry: 1,
  });

  const [localNow, setLocalNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setLocalNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const now =
    query.data === undefined
      ? undefined
      : chainNow(query.data.chainTime, query.data.anchorLocal, localNow);

  return {
    period: query.data?.period,
    chainTime: query.data?.chainTime,
    now,
    isLoading: query.isLoading,
    error: query.error,
  };
}
