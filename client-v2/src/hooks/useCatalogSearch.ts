import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  searchDatasets,
  type SearchParams,
  type SearchResultPage,
} from "@/lib/catalog-search";

// S-06 data layer: one query per search/page. TanStack Query caches the
// index reads and keeps the previous page visible while the next loads, so
// pagination has no flicker and the browser issues a single request per
// action (A-26/A-28).
export function useCatalogSearch(params: SearchParams) {
  return useQuery<SearchResultPage>({
    queryKey: ["catalog-search", params],
    queryFn: () => searchDatasets(params),
    placeholderData: keepPreviousData,
    staleTime: 5_000,
  });
}
