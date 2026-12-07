import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { searchDatasets, type SearchParams } from "@/lib/catalog-search";

vi.mock("@/lib/catalog-search", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/catalog-search")>();
  return { ...actual, searchDatasets: vi.fn() };
});

import { useCatalogSearch } from "./useCatalogSearch";

const PARAMS: SearchParams = {
  type: "genomics",
  mode: "total",
  criteria: { format: "VCF" },
  page: 1,
  pageSize: 20,
};

function wrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

function newClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useCatalogSearch", () => {
  it("runs one query per params and returns the page", async () => {
    const page = { items: [], total: 2, page: 1, pageSize: 20 };
    vi.mocked(searchDatasets).mockResolvedValue(page);

    const { result } = renderHook(() => useCatalogSearch(PARAMS), {
      wrapper: wrapper(newClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(page);
    expect(searchDatasets).toHaveBeenCalledTimes(1);
    expect(searchDatasets).toHaveBeenCalledWith(PARAMS);
  });

  it("exposes the error when the index fails", async () => {
    vi.mocked(searchDatasets).mockRejectedValue(new Error("index down"));

    const { result } = renderHook(() => useCatalogSearch(PARAMS), {
      wrapper: wrapper(newClient()),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe("index down");
  });
});
