import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeAll } from "vitest";
import { SessionProvider } from "@/session";
import { useRoles } from "@/hooks/useRoles";

// FR-010 (role deduction in one single read, equivalent to App.js:44-49)
// and FR-011 (single view per role, guaranteed by P24): mirror of the
// behavior frozen in 08-roles-cliente of the legacy client.

// Simulated connection: connected session with a fake provider.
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

// Fake contract: the three flags are set per test.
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
  if (roles.isLoading) return <p>reading…</p>;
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

describe("role deduction in one single read (FR-010)", () => {
  it("account without roles: buyer (by negation)", async () => {
    flags.admin = false;
    flags.vendor = false;
    mount();
    await waitFor(() => expect(screen.getByText("role:buyer")).toBeTruthy());
  });

  it("account with only admin: admin", async () => {
    flags.admin = true;
    flags.vendor = false;
    mount();
    await waitFor(() => expect(screen.getByText("role:admin")).toBeTruthy());
  });

  it("account with only vendor: vendor", async () => {
    flags.admin = false;
    flags.vendor = true;
    mount();
    await waitFor(() => expect(screen.getByText("role:vendor")).toBeTruthy());
  });
});
