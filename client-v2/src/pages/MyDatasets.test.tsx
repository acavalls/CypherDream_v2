import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SellerDataset } from "@/hooks/useSellerDatasets";
import type { DatasetMetadata } from "@/lib/catalog-metadata";
import { SEX_CODES } from "@/lib/catalog-metadata";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/useRoles", () => ({ useRoles: vi.fn() }));
vi.mock("@/hooks/useSellerDatasets", () => ({ useSellerDatasets: vi.fn() }));
vi.mock("@/hooks/useCatalogMutations", () => ({
  useCatalogMutations: vi.fn(),
}));
vi.mock("@/hooks/useOutboxSync", () => ({ useOutboxSync: vi.fn() }));

import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { useSellerDatasets } from "@/hooks/useSellerDatasets";
import { useCatalogMutations } from "@/hooks/useCatalogMutations";
import MyDatasets from "./MyDatasets";

const OWNER = `0x${"ab".repeat(20)}`;
const ACTIVE_ID = `0x${"11".repeat(32)}`;
const RETIRED_ID = `0x${"22".repeat(32)}`;

const METADATA = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: SEX_CODES[0],
} as unknown as DatasetMetadata;

const activeDataset: SellerDataset = {
  id: ACTIVE_ID,
  owner: OWNER,
  priceWei: "70000000000000000",
  active: true,
  metadata: METADATA,
  indexed: true,
  indexState: "synced",
};

const retiredDataset: SellerDataset = {
  id: RETIRED_ID,
  owner: OWNER,
  priceWei: "0",
  active: false,
  metadata: METADATA,
  indexed: true,
  indexState: "pending",
};

function mutation() {
  return { mutate: vi.fn(), isPending: false, error: null };
}

let updatePrice = mutation();
let remove = mutation();
let republish = mutation();

function configure({
  role = "vendor",
  datasets = [activeDataset, retiredDataset],
}: {
  role?: "vendor" | "admin" | "buyer";
  datasets?: SellerDataset[];
} = {}) {
  vi.mocked(useSession).mockReturnValue({
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: OWNER,
    canWrite: true,
    retry: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);

  vi.mocked(useRoles).mockReturnValue({
    data: {
      admin: role === "admin",
      vendor: role === "vendor",
      owner: false,
      role,
    },
    isLoading: false,
    isError: false,
    error: null,
  } as unknown as ReturnType<typeof useRoles>);

  vi.mocked(useSellerDatasets).mockReturnValue({
    datasets,
    active: datasets.filter((dataset) => dataset.active),
    retired: datasets.filter((dataset) => !dataset.active),
    loading: false,
    error: null,
    refetch: vi.fn(),
  });

  updatePrice = mutation();
  remove = mutation();
  republish = mutation();
  vi.mocked(useCatalogMutations).mockReturnValue({
    publish: mutation(),
    updatePrice,
    remove,
    republish,
  } as unknown as ReturnType<typeof useCatalogMutations>);
}

function renderPage() {
  return render(
    <MemoryRouter>
      <MyDatasets />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MyDatasets", () => {
  it("lists active and retired datasets with index badges", () => {
    configure();
    renderPage();
    expect(screen.getByText("1 active · 1 retired")).toBeTruthy();
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("Retired")).toBeTruthy();
    const badges = screen.getAllByRole("status").map((badge) => badge.textContent);
    expect(badges).toContain("Synced");
    expect(badges).toContain("Pending index");
  });

  it("shows a clear empty state", () => {
    configure({ datasets: [] });
    renderPage();
    expect(
      screen.getByText(
        "No datasets yet. Publish your first dataset to see it here."
      )
    ).toBeTruthy();
  });

  it("blocks non-vendor roles", () => {
    configure({ role: "buyer" });
    renderPage();
    expect(
      screen.getByText(
        "Vendor access only. Ask an administrator to approve your vendor status."
      )
    ).toBeTruthy();
    expect(screen.queryByText("1 active · 1 retired")).toBeNull();
  });

  it("updates the price of an active dataset", () => {
    configure();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Edit price" }));
    fireEvent.change(screen.getByLabelText("New price in ETH"), {
      target: { value: "0.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(updatePrice.mutate).toHaveBeenCalledWith({
      id: ACTIVE_ID,
      price: "0.5",
    });
  });

  it("removes an active dataset after confirmation", () => {
    configure();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm removal" }));
    expect(remove.mutate).toHaveBeenCalledWith({ id: ACTIVE_ID });
  });

  it("republishes a retired dataset", () => {
    configure();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Republish" }));
    fireEvent.change(screen.getByLabelText("Price (ETH)"), {
      target: { value: "1.2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Republish dataset" }));
    expect(republish.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: RETIRED_ID, price: "1.2" })
    );
  });
});
