import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IndexedDataset } from "@/lib/catalog-api";
import type { SearchResultPage } from "@/lib/catalog-search";
import { searchDatasets, type SearchParams } from "@/lib/catalog-search";

vi.mock("@/lib/catalog-search", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/catalog-search")>();
  return { ...actual, searchDatasets: vi.fn() };
});

import Marketplace from "./Marketplace";

const DATASET: IndexedDataset = {
  id: `0x${"11".repeat(32)}`,
  owner: `0x${"ab".repeat(20)}`,
  priceWei: "70000000000000000",
  active: true,
  metadata: {
    schemaVersion: "1.0",
    type: "genomics",
    format: "VCF",
    sex: {
      system: "http://hl7.org/fhir/administrative-gender",
      code: "female",
      display: "Female",
    },
  },
  stateBlock: 1,
  stateLogIndex: 0,
};

function page(overrides: Partial<SearchResultPage> = {}): SearchResultPage {
  return {
    items: [DATASET],
    total: 45,
    page: 1,
    pageSize: 20,
    ...overrides,
  };
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Marketplace />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function lastParams(): SearchParams {
  const calls = vi.mocked(searchDatasets).mock.calls;
  return calls[calls.length - 1][0];
}

beforeEach(() => {
  vi.mocked(searchDatasets).mockReset();
  vi.mocked(searchDatasets).mockImplementation(async (params) =>
    page({ page: params.page })
  );
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("Marketplace", () => {
  it("loads the first page of the active catalog on mount (A-58)", async () => {
    renderPage();
    expect(await screen.findByText(DATASET.id)).toBeTruthy();
    expect(searchDatasets).toHaveBeenCalledTimes(1);
    expect(lastParams()).toEqual({
      type: "genomics",
      mode: "total",
      criteria: {},
      page: 1,
      pageSize: 20,
    });
  });

  it("renders a single search form (A-22)", async () => {
    renderPage();
    await screen.findByText(DATASET.id);
    expect(screen.getAllByTestId("catalog-search-form")).toHaveLength(1);
  });

  it("filters by the entered criteria with a single read", async () => {
    renderPage();
    await screen.findByText(DATASET.id);
    fireEvent.change(screen.getByLabelText("Country"), {
      target: { value: "España" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(lastParams()).toEqual({
        type: "genomics",
        mode: "total",
        criteria: { country: "España" },
        page: 1,
        pageSize: 20,
      })
    );
    expect(searchDatasets).toHaveBeenCalledTimes(2);
  });

  it("switches to partial mode", async () => {
    renderPage();
    await screen.findByText(DATASET.id);
    fireEvent.click(screen.getByLabelText("Partial match"));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(lastParams()).toMatchObject({
        mode: "partial",
        criteria: {},
        page: 1,
      })
    );
  });

  it("paginates to the next page", async () => {
    renderPage();
    await screen.findByText(DATASET.id);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(lastParams()).toMatchObject({ page: 2 }));
  });
});
