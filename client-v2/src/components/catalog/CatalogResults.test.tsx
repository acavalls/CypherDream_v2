import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { IndexedDataset } from "@/lib/catalog-api";
import type { SearchResultPage } from "@/lib/catalog-search";
import CatalogResults from "./CatalogResults";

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
    total: 21,
    page: 1,
    pageSize: 20,
    ...overrides,
  };
}

function renderResults(props: Partial<Parameters<typeof CatalogResults>[0]> = {}) {
  const callbacks = {
    onRetry: vi.fn(),
    onPrevious: vi.fn(),
    onNext: vi.fn(),
  };
  render(
    <MemoryRouter>
      <CatalogResults
        data={page()}
        loading={false}
        error={null}
        {...callbacks}
        {...props}
      />
    </MemoryRouter>
  );
  return callbacks;
}

describe("CatalogResults", () => {
  it("renders datasets with a link to the detail page", () => {
    renderResults();
    const link = screen.getByRole("link", { name: DATASET.id });
    expect(link.getAttribute("href")).toBe(`/marketplace/${DATASET.id}`);
    expect(screen.getByText("0.07 ETH")).toBeTruthy();
    expect(screen.getByText("Genomics · VCF · Female")).toBeTruthy();
    expect(screen.getByText("21 datasets")).toBeTruthy();
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();
  });

  it("shows the empty state", () => {
    renderResults({ data: page({ items: [], total: 0 }) });
    expect(screen.getByText("No datasets match your search.")).toBeTruthy();
  });

  it("shows the error and retries", () => {
    const callbacks = renderResults({
      data: null,
      error: new Error("index down"),
    });
    expect(screen.getByRole("alert").textContent).toContain("index down");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(callbacks.onRetry).toHaveBeenCalledTimes(1);
  });

  it("paginates with previous and next", () => {
    const callbacks = renderResults({
      data: page({ page: 2, total: 21 }),
    });
    expect(
      (screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(
      (screen.getByRole("button", { name: "Next" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(callbacks.onPrevious).toHaveBeenCalledTimes(1);
  });

  it("disables previous on the first page and enables next", () => {
    renderResults({ data: page({ page: 1, total: 21 }) });
    expect(
      (screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Next" }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
  });
});
