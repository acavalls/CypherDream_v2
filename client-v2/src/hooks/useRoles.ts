import { useQuery } from "@tanstack/react-query";
import { BrowserProvider, Contract } from "ethers";
import { useSesion } from "@/sesion";
import { crearContrato } from "@/lib/contrato";

// Deducción de roles en UNA sola lectura por carga (FR-010, equivalente
// a App.js:44-49 del legado): admin y vendedor se consultan y el
// comprador se deduce por negación. Con P24 el doble rol es imposible,
// pero la precedencia se conserva defensivamente (admin > vendedor).

export type Rol = "admin" | "vendedor" | "comprador";

export interface RolesLeidos {
  admin: boolean;
  vendedor: boolean;
  propietario: boolean;
  rol: Rol;
}

async function leerRoles(contrato: Contract, cuenta: string): Promise<RolesLeidos> {
  const [admin, vendedor, propietario] = await Promise.all([
    contrato.checkAdminStatus(cuenta),
    contrato.checkDataOwnerStatus(cuenta),
    contrato.checkMKOwnerStatus(cuenta),
  ]);
  const esAdmin = Boolean(admin);
  const esVendedor = Boolean(vendedor);
  const rol: Rol = esAdmin ? "admin" : esVendedor ? "vendedor" : "comprador";
  return { admin: esAdmin, vendedor: esVendedor, propietario: Boolean(propietario), rol };
}

export function useRoles() {
  const sesion = useSesion();
  return useQuery<RolesLeidos>({
    queryKey: ["roles", sesion.cuenta],
    queryFn: () => {
      const contrato = crearContrato(sesion.provider as BrowserProvider);
      return leerRoles(contrato, sesion.cuenta as string);
    },
    enabled: sesion.estado === "conectada" && sesion.cuenta !== null,
    staleTime: Infinity,
    retry: 1,
  });
}
