import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeAll } from "vitest";
import { SesionProvider } from "@/sesion";
import { useRoles } from "@/hooks/useRoles";

// FR-010 (deducción de roles en una lectura, equivalente a App.js:44-49)
// y FR-011 (vista única por rol, garantizada por P24): espejo del
// comportamiento congelado en 08-roles-cliente del legado.

// Conexión simulada: sesión conectada con provider de mentira.
vi.mock("@/lib/web3", () => ({
  conectarCartera: vi.fn(async () => ({
    estado: "conectada",
    provider: {} as never,
    signer: {} as never,
    cuenta: "0x2222222222222222222222222222222222222222",
    chainId: 31337n,
  })),
  CHAIN_ID_ESPERADO: 31337n,
  carteraDisponible: () => true,
}));

// Contrato de mentira: los tres flags se fijan por test.
const estado = { admin: false, vendedor: false, propietario: false };
vi.mock("@/lib/contrato", () => ({
  crearContrato: () => ({
    checkAdminStatus: async () => estado.admin,
    checkDataOwnerStatus: async () => estado.vendedor,
    checkMKOwnerStatus: async () => estado.propietario,
  }),
  DIRECCION_CONTRATO: "0x0000000000000000000000000000000000000001",
  contratoConfigurado: () => true,
}));

function PantallaRol() {
  const roles = useRoles();
  if (roles.isLoading) return <p>leyendo…</p>;
  if (roles.isError) return <p>error</p>;
  return <p>rol:{roles.data?.rol}</p>;
}

function montar() {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={cliente}>
      <SesionProvider>
        <PantallaRol />
      </SesionProvider>
    </QueryClientProvider>
  );
}

beforeAll(() => {
  estado.admin = false;
  estado.vendedor = false;
  estado.propietario = false;
});

describe("deducción de roles en una lectura (FR-010)", () => {
  it("cuenta sin roles: comprador (negación)", async () => {
    estado.admin = false;
    estado.vendedor = false;
    montar();
    await waitFor(() => expect(screen.getByText("rol:comprador")).toBeTruthy());
  });

  it("cuenta solo admin: admin", async () => {
    estado.admin = true;
    estado.vendedor = false;
    montar();
    await waitFor(() => expect(screen.getByText("rol:admin")).toBeTruthy());
  });

  it("cuenta solo vendedor: vendedor", async () => {
    estado.admin = false;
    estado.vendedor = true;
    montar();
    await waitFor(() => expect(screen.getByText("rol:vendedor")).toBeTruthy());
  });
});
