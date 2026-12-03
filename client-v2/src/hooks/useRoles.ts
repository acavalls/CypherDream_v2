import { useQuery } from "@tanstack/react-query";
import { BrowserProvider, Contract } from "ethers";
import { useSession } from "@/session";
import { createContract } from "@/lib/contract";

// Deducción de roles en UNA sola lectura por carga (FR-010, equivalente
// a App.js:44-49 del legado): admin y vendedor se consultan y el
// comprador se deduce por negación. Con P24 el doble rol es imposible,
// pero la precedencia se conserva defensivamente (admin > vendedor).

export type Role = "admin" | "vendor" | "buyer";

export interface RolesSnapshot {
  admin: boolean;
  vendor: boolean;
  owner: boolean;
  role: Role;
}

async function readRoles(contract: Contract, account: string): Promise<RolesSnapshot> {
  const [admin, vendor, owner] = await Promise.all([
    contract.checkAdminStatus(account),
    contract.checkDataOwnerStatus(account),
    contract.checkMKOwnerStatus(account),
  ]);
  const isAdmin = Boolean(admin);
  const isVendor = Boolean(vendor);
  const role: Role = isAdmin ? "admin" : isVendor ? "vendor" : "buyer";
  return {
    admin: isAdmin,
    vendor: isVendor,
    owner: Boolean(owner),
    role,
  };
}

export function useRoles() {
  const session = useSession();
  return useQuery<RolesSnapshot>({
    queryKey: ["roles", session.account],
    queryFn: () => {
      const contract = createContract(session.provider as BrowserProvider);
      return readRoles(contract, session.account as string);
    },
    enabled: session.state === "connected" && session.account !== null,
    staleTime: Infinity,
    retry: 1,
  });
}
