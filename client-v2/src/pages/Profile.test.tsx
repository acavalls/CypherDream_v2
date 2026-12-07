import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/useRoles", () => ({ useRoles: vi.fn() }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: vi.fn() }));
vi.mock("@/hooks/useChainClock", () => ({ useChainClock: vi.fn() }));
vi.mock("@/hooks/useBuyerDatasets", () => ({ useBuyerDatasets: vi.fn() }));
vi.mock("@/hooks/useSellerSales", () => ({ useSellerSales: vi.fn() }));
vi.mock("@/components/admin/AdminPanel", () => ({
  default: () => <div>AdminPanel</div>,
}));
vi.mock("@/components/catalog/OwnerFeesPanel", () => ({
  default: () => <div>OwnerFeesPanel</div>,
}));
vi.mock("@/components/catalog/BuyerDatasetList", () => ({
  default: () => <div>BuyerDatasetList</div>,
}));
vi.mock("@/components/catalog/SellerSalesList", () => ({
  default: () => <div>SellerSalesList</div>,
}));
vi.mock("@/components/emergency/EmergencyPanel", () => ({
  default: () => <div>EmergencyPanel</div>,
}));
vi.mock("@/components/timing/WithdrawalCountdown", () => ({
  default: () => <div>Countdown</div>,
}));

import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { usePermissions } from "@/hooks/usePermissions";
import { useChainClock } from "@/hooks/useChainClock";
import { useBuyerDatasets } from "@/hooks/useBuyerDatasets";
import { useSellerSales } from "@/hooks/useSellerSales";
import Profile from "./Profile";

const ACCOUNT = `0x${"ab".repeat(20)}`;

function session() {
  return {
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: ACCOUNT,
    canWrite: true,
    retry: vi.fn(),
  } as unknown as ReturnType<typeof useSession>;
}

function roles(role: "admin" | "vendor" | "buyer", owner: boolean) {
  return {
    data: {
      admin: role === "admin",
      vendor: role === "vendor",
      owner,
      role,
    },
    isLoading: false,
    isError: false,
    error: null,
  } as unknown as ReturnType<typeof useRoles>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
  vi.mocked(usePermissions).mockReturnValue({
    pendingRequests: [],
    loading: false,
    error: null,
    approveRequest: { mutate: vi.fn(), isPending: false, isError: false, error: null },
    rejectRequest: { mutate: vi.fn(), isPending: false, isError: false, error: null },
    addAdmin: { mutate: vi.fn(), isPending: false, isError: false, error: null },
    removeAdmin: { mutate: vi.fn(), isPending: false, isError: false, error: null },
    removeVendor: { mutate: vi.fn(), isPending: false, isError: false, error: null },
    requestVendorRole: {
      mutate: vi.fn(),
      isPending: false,
      isError: false,
      isSuccess: false,
      error: null,
    },
  } as unknown as ReturnType<typeof usePermissions>);
  vi.mocked(useChainClock).mockReturnValue({
    chainTime: undefined,
    now: undefined,
    period: undefined,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof useChainClock>);
  vi.mocked(useBuyerDatasets).mockReturnValue({
    datasets: [],
    loading: false,
    error: null,
  } as unknown as ReturnType<typeof useBuyerDatasets>);
  vi.mocked(useSellerSales).mockReturnValue({
    sales: [],
    loading: false,
    error: null,
  } as unknown as ReturnType<typeof useSellerSales>);
});

function mount() {
  render(
    <MemoryRouter>
      <Profile />
    </MemoryRouter>
  );
}

describe("Profile emergency card visibility (S-09, FR-009)", () => {
  it("shows Emergency to the owner even when not an admin", () => {
    vi.mocked(useRoles).mockReturnValue(roles("buyer", true));
    mount();
    expect(screen.getByText("EmergencyPanel")).toBeTruthy();
    expect(screen.getByText("BuyerDatasetList")).toBeTruthy();
  });

  it("does not show Emergency to an admin that is not the owner", () => {
    vi.mocked(useRoles).mockReturnValue(roles("admin", false));
    mount();
    expect(screen.queryByText("EmergencyPanel")).toBeNull();
    expect(screen.getByText("AdminPanel")).toBeTruthy();
  });

  it("does not show Emergency to a vendor or a buyer that is not the owner", () => {
    vi.mocked(useRoles).mockReturnValue(roles("vendor", false));
    mount();
    expect(screen.queryByText("EmergencyPanel")).toBeNull();
    expect(screen.getByText("SellerSalesList")).toBeTruthy();
  });

  it("does not show Emergency to a buyer that is not the owner", () => {
    vi.mocked(useRoles).mockReturnValue(roles("buyer", false));
    mount();
    expect(screen.queryByText("EmergencyPanel")).toBeNull();
  });
});
