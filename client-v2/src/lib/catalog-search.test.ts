import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SEARCH_FIELDS,
  buildSearchQuery,
  searchDatasets,
  type SearchParams,
} from "./catalog-search";
import { CATALOG_API_BASE, CatalogApiError } from "./catalog-api";
import {
  ANATOMY_CODES,
  DEVICE_MANUFACTURERS,
  GENOMICS_FORMATS,
  MODALITY_CODES,
  SEX_CODES,
} from "./catalog-metadata";

function params(overrides: Partial<SearchParams> = {}): SearchParams {
  return {
    type: "genomics",
    mode: "total",
    criteria: {},
    page: 1,
    pageSize: 20,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("buildSearchQuery", () => {
  it("serializes type, mode, page and pageSize", () => {
    const query = buildSearchQuery(params({ mode: "partial", page: 2 }));
    expect(query.get("type")).toBe("genomics");
    expect(query.get("mode")).toBe("partial");
    expect(query.get("page")).toBe("2");
    expect(query.get("pageSize")).toBe("20");
  });

  it("omits empty and whitespace-only criteria", () => {
    const query = buildSearchQuery(
      params({ criteria: { format: "VCF", country: "   ", age: "" } })
    );
    expect(query.get("format")).toBe("VCF");
    expect(query.has("country")).toBe(false);
    expect(query.has("age")).toBe(false);
  });

  it("trims criterion values", () => {
    const query = buildSearchQuery(
      params({ criteria: { country: "  España  " } })
    );
    expect(query.get("country")).toBe("España");
  });

  it("omits fields that do not apply to the selected type", () => {
    const query = buildSearchQuery(
      params({ type: "genomics", criteria: { modality: "XR", format: "BAM" } })
    );
    expect(query.get("format")).toBe("BAM");
    expect(query.has("modality")).toBe(false);
  });

  it("rejects select values outside the closed list (RN-38)", () => {
    expect(() =>
      buildSearchQuery(params({ criteria: { sex: "Male" } }))
    ).toThrow(/Invalid Sex value/);
  });

  it("exposes the same closed lists as publishing", () => {
    const genomics = SEARCH_FIELDS.genomics;
    const imaging = SEARCH_FIELDS.imaging;

    const optionsOf = (type: "genomics" | "imaging", key: string) =>
      (type === "genomics" ? genomics : imaging)
        .find((field) => field.key === key)
        ?.options?.map((option) => option.value);

    expect(optionsOf("genomics", "format")).toEqual([...GENOMICS_FORMATS]);
    expect(optionsOf("genomics", "sex")).toEqual(
      SEX_CODES.map((code) => code.code)
    );
    expect(optionsOf("imaging", "modality")).toEqual(
      MODALITY_CODES.map((code) => code.code)
    );
    expect(optionsOf("imaging", "anatomy")).toEqual(
      ANATOMY_CODES.map((code) => code.code)
    );
    expect(optionsOf("imaging", "device")).toEqual([...DEVICE_MANUFACTURERS]);
  });
});

describe("searchDatasets", () => {
  it("calls the catalog endpoint with the serialized query and returns the page", async () => {
    const page = { items: [], total: 0, page: 1, pageSize: 20 };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => page,
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchDatasets(
      params({ criteria: { format: "VCF" }, page: 3 })
    );

    expect(result).toEqual(page);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url.startsWith(`${CATALOG_API_BASE}/datasets?`)).toBe(true);
    expect(url).toContain("format=VCF");
    expect(url).toContain("page=3");
  });

  it("throws a CatalogApiError on a non-ok response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: "mode must be total or partial" }),
      })
    );

    await expect(searchDatasets(params())).rejects.toBeInstanceOf(
      CatalogApiError
    );
  });
});
