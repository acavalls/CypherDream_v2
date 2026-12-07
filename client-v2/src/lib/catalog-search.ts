import {
  ANATOMY_CODES,
  DEVICE_MANUFACTURERS,
  GENOMICS_FORMATS,
  MODALITY_CODES,
  SEX_CODES,
} from "./catalog-metadata";
import {
  CATALOG_API_BASE,
  toApiError,
  type IndexedDataset,
} from "./catalog-api";

// S-06 search client. The server (catalog-api) owns the filtering semantics
// (total = intersection, partial = union; empty criteria do not filter; zero
// criteria return the active catalog, A-58). This module only serializes the
// query and reuses the closed lists that publishing (S-02) already offers so
// both forms speak the same standard vocabulary (RN-38).

export type DatasetType = "genomics" | "imaging";
export type SearchMode = "total" | "partial";

export interface SearchCriteria {
  owner?: string;
  format?: string;
  sex?: string;
  age?: string;
  country?: string;
  modality?: string;
  anatomy?: string;
  device?: string;
  resolution?: string;
}

export interface SearchParams {
  type: DatasetType;
  mode: SearchMode;
  criteria: SearchCriteria;
  page: number;
  pageSize: number;
}

export interface SearchResultPage {
  items: IndexedDataset[];
  total: number;
  page: number;
  pageSize: number;
}

export type SearchFieldKind = "select" | "number" | "text" | "address";

export interface SearchFieldOption {
  value: string;
  label: string;
}

export interface SearchField {
  key: keyof SearchCriteria;
  label: string;
  kind: SearchFieldKind;
  options?: readonly SearchFieldOption[];
}

export const DEFAULT_PAGE_SIZE = 20;

function selectOptions(
  values: readonly { value: string; label: string }[]
): readonly SearchFieldOption[] {
  return values;
}

export const SEARCH_FIELDS: Record<DatasetType, readonly SearchField[]> = {
  genomics: [
    { key: "owner", label: "Owner address", kind: "address" },
    {
      key: "format",
      label: "Format",
      kind: "select",
      options: selectOptions(
        GENOMICS_FORMATS.map((value) => ({ value, label: value }))
      ),
    },
    {
      key: "sex",
      label: "Sex",
      kind: "select",
      options: selectOptions(
        SEX_CODES.map((code) => ({ value: code.code, label: code.display }))
      ),
    },
    { key: "age", label: "Age", kind: "number" },
    { key: "country", label: "Country", kind: "text" },
  ],
  imaging: [
    { key: "owner", label: "Owner address", kind: "address" },
    {
      key: "modality",
      label: "Modality",
      kind: "select",
      options: selectOptions(
        MODALITY_CODES.map((code) => ({
          value: code.code,
          label: code.display,
        }))
      ),
    },
    {
      key: "anatomy",
      label: "Anatomy",
      kind: "select",
      options: selectOptions(
        ANATOMY_CODES.map((code) => ({
          value: code.code,
          label: code.display,
        }))
      ),
    },
    {
      key: "device",
      label: "Device",
      kind: "select",
      options: selectOptions(
        DEVICE_MANUFACTURERS.map((value) => ({ value, label: value }))
      ),
    },
    { key: "resolution", label: "Resolution", kind: "text" },
  ],
};

// Serializes the search into query parameters, omitting empty criteria and
// fields that do not apply to the selected type. Select fields (closed
// taxonomies) reject values outside their list (RN-38).
export function buildSearchQuery(params: SearchParams): URLSearchParams {
  const search = new URLSearchParams();
  search.set("type", params.type);
  search.set("mode", params.mode);
  search.set("page", String(params.page));
  search.set("pageSize", String(params.pageSize));
  for (const field of SEARCH_FIELDS[params.type]) {
    const raw = params.criteria[field.key];
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (value.length === 0) continue;
    if (field.kind === "select" && field.options) {
      if (!field.options.some((option) => option.value === value)) {
        throw new Error(`Invalid ${field.label} value.`);
      }
    }
    search.set(field.key, value);
  }
  return search;
}

export async function searchDatasets(
  params: SearchParams
): Promise<SearchResultPage> {
  const query = buildSearchQuery(params);
  const response = await fetch(
    `${CATALOG_API_BASE}/datasets?${query.toString()}`
  );
  if (!response.ok) {
    throw await toApiError(response);
  }
  return (await response.json()) as SearchResultPage;
}
