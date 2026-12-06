import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useDatasetView", () => ({ useDatasetView: vi.fn() }));
vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/usePurchaseDataset", () => ({ usePurchaseDataset: vi.fn() }));

import { useDatasetView } from "@/hooks/useDatasetView";
import { useSession } from "@/session";
import { usePurchaseDataset } from "@/hooks/usePurchaseDataset";
import DatasetDetail from "./DatasetDetail";

const ID = `0x${"11".repeat(32)}`;
const OWNER = `0x${"ab".repeat(20)}`;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketplace/:id" element={<DatasetDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue({
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: `0x${"cd".repeat(20)}`,
    canWrite: true,
    retry: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
  vi.mocked(usePurchaseDataset).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    data: undefined,
  } as unknown as ReturnType<typeof usePurchaseDataset>);
});

describe("DatasetDetail (S-03)", () => {
  it("shows an invalid identifier error", () => {
    vi.mocked(useDatasetView).mockReturnValue({
      id: null,
      idError: "Dataset ID must be 0x followed by 64 hex characters.",
      index: null,
      chain: null,
      consistency: null,
      indexLoading: false,
      chainLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderAt(`/marketplace/${ID}`);
    expect(screen.getByRole("alert").textContent).toMatch(/invalid dataset identifier/i);
  });

  it("renders metadata, owner and price and offers the purchase", () => {
    vi.mocked(useDatasetView).mockReturnValue({
      id: ID,
      idError: null,
      index: {
        id: ID,
        owner: OWNER,
        priceWei: "2000000000000000000",
        active: true,
        metadata: { type: "genomics", format: "VCF" },
        stateBlock: 1,
        stateLogIndex: 0,
      },
      chain: { owner: OWNER, priceWei: 2_000_000_000_000_000_000n, active: true },
      consistency: { ok: true, valueWei: 2_000_000_000_000_000_000n },
      indexLoading: false,
      chainLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderAt(`/marketplace/${ID}`);
    expect(screen.getByText("genomics")).toBeTruthy();
    expect(screen.getByText(OWNER)).toBeTruthy();
    expect(screen.getByRole("button", { name: /buy for 2 eth/i })).toBeTruthy();
  });

  it("shows the retired state and does not offer the purchase", () => {
    vi.mocked(useDatasetView).mockReturnValue({
      id: ID,
      idError: null,
      index: {
        id: ID,
        owner: OWNER,
        priceWei: "0",
        active: false,
        metadata: {},
        stateBlock: 1,
        stateLogIndex: 0,
      },
      chain: { owner: OWNER, priceWei: 0n, active: false },
      consistency: { ok: true, valueWei: 0n },
      indexLoading: false,
      chainLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderAt(`/marketplace/${ID}`);
    expect(screen.getByText("Retired")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /buy/i })).toBeNull();
    expect(screen.getByRole("alert").textContent).toMatch(/no longer available/i);
  });
});
