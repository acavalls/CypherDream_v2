import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserProvider, Contract, JsonRpcSigner, isAddress } from "ethers";
import { useSesion } from "@/sesion";
import { crearContrato, crearContratoFirmado } from "@/lib/contrato";

// Operativa de personal POR IDENTIDAD (FR-005..FR-008, P13/P24): la
// lista de pendientes se lee del contrato y cada mutación refresca
// desde el contrato tras confirmarse. Nada de copias locales mutadas
// por índice: el bug A-43 del legado (Admin.js:94-99, 107-112) no tiene
// aquí punto de anclaje.

export function useSolicitudes() {
  const sesion = useSesion();
  const clienteConsultas = useQueryClient();

  const consulta = useQuery<string[]>({
    queryKey: ["solicitudes", sesion.cuenta],
    queryFn: () => {
      const contrato = crearContrato(sesion.provider as BrowserProvider);
      return contrato
        .getDataOwnerRequestStatusArray()
        .then((lista: string[]) => lista.map((d) => String(d)));
    },
    enabled: sesion.estado === "conectada",
    staleTime: 0,
  });

  function mutacion<TArgs extends string[]>(
    clave: string,
    enviar: (contrato: Contract, args: TArgs) => Promise<unknown>
  ) {
    return useMutation({
      mutationFn: async (args: TArgs) => {
        for (const a of args) {
          if (!isAddress(a)) throw new Error(`Dirección inválida: ${a}`);
        }
        const contrato = crearContratoFirmado(sesion.signer as JsonRpcSigner);
        await enviar(contrato, args);
      },
      onSuccess: () => {
        void clienteConsultas.invalidateQueries({ queryKey: ["solicitudes"] });
        void clienteConsultas.invalidateQueries({ queryKey: ["roles"] });
      },
      mutationKey: [clave],
    });
  }

  const aprobarSolicitud = mutacion<[string]>("aprobarSolicitud", (c, [d]) =>
    c.addDataOwnerStatus(d)
  );
  const rechazarSolicitud = mutacion<[string]>("rechazarSolicitud", (c, [d]) =>
    c.removeDataOwnerStatusRequest(d)
  );
  const darAltaAdmin = mutacion<[string]>("darAltaAdmin", (c, [d]) => c.addAdmin(d));
  const darBajaAdmin = mutacion<[string]>("darBajaAdmin", (c, [d]) =>
    c.removeAdmin(d)
  );
  const darBajaVendedor = mutacion<[string]>("darBajaVendedor", (c, [d]) =>
    c.removeDataOwnerStatus(d)
  );
  const solicitarVendedor = mutacion<[]>("solicitarVendedor", (c) =>
    c.requestDataOwnerStatus()
  );

  return {
    solicitudes: consulta.data ?? [],
    cargando: consulta.isLoading,
    error: consulta.error,
    aprobarSolicitud,
    rechazarSolicitud,
    darAltaAdmin,
    darBajaAdmin,
    darBajaVendedor,
    solicitarVendedor,
  };
}
