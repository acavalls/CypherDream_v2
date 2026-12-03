import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeAll } from "vitest";
import { SessionProvider } from "@/session";
import { useRoles } from "@/hooks/useRoles";

// FR-010 (deducción de roles en una lectura, equivalente a App.js:44-49)
// y FR-011 (vista única por rol, garantizada por P24): espejo del
// comportamiento congelado en 08-roles-cliente del legado.

// Conexión simulada: sesión conectada con provider de mentira.
vi.mock("@/lib/web3", () => ({
  connectWallet: vi.fn(async () => ({
    state: "connected",
    provider: {} as never,
    signer: {} as never,
    account: "0x2222222222222222222222222222222222222222",
    chainId: 31337n,
  })),
  EXPECTED_CHAIN_ID: 31337n,
  walletAvailable: () => true,
}));

// Contrato de mentira: los tres flags se fijan por test.
const flags = { admin: false, vendor: false, owner: false };
vi.mock("@/lib/contract", () => ({
  createContract: () => ({
    checkAdminStatus: async () => flags.admin,
    checkDataOwnerStatus: async () => flags.vendor,
    checkMKOwnerStatus: async () => flags.owner,
  }),
  CONTRACT_ADDRESS: "0x0000000000000000000000000000000000000001",
  contractConfigured: () => true,
}));

function RoleScreen() {
  const roles = useRoles();
  if (roles.isLoading) return <p>leyendo…</p>;
  if (roles.isError) return <p>error</p>;
  return <p>role:{roles.data?.role}</p>;
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <RoleScreen />
      </SessionProvider>
    </QueryClientProvider>
  );
}

beforeAll(() => {
  flags.admin = false;
  flags.vendor = false;
  flags.owner = false;
});

describe("deducción de roles en una lectura (FR-010)", () => {
  it("cuenta sin roles: comprador (negación)", async () => {
    flags.admin = false;
    flags.vendor = false;
    mount();
    await waitFor(() => expect(screen.getByText("role:buyer")).toBeTruthy());
  });

  it("cuenta solo admin: admin", async () => {
    flags.admin = true;
    flags.vendor = false;
    mount();
    await waitFor(() => expect(screen.getByText("role:admin")).toBeTruthy());
  });

  it("cuenta solo vendedor: vendedor", async () => {
    flags.admin = false;
    flags.vendor = true;
    mount();
    await waitFor(() => expect(screen.getByText("role:vendor")).toBeTruthy());
  });
});
