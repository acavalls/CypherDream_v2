import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { normalizeDatasetId } from "@/lib/identifier";
import { Button } from "@/components/ui/button";
import CatalogSearchForm, {
  type SearchSubmission,
} from "@/components/catalog/CatalogSearchForm";
import CatalogResults from "@/components/catalog/CatalogResults";
import { useCatalogSearch } from "@/hooks/useCatalogSearch";
import { DEFAULT_PAGE_SIZE, type SearchParams } from "@/lib/catalog-search";

// S-06 marketplace: browse the active catalog (A-58) and search it with the
// two legacy modes (total = intersection, partial = union; RN-39/RN-40). A
// single form and a single index read per search/page replace the duplicated
// legacy searcher (A-22/A-26/A-28/A-30). The identifier entry point of S-03
// is kept as a secondary utility.

const INITIAL_SUBMISSION: SearchSubmission = {
  type: "genomics",
  mode: "total",
  criteria: {},
};

export default function Marketplace() {
  const navigate = useNavigate();
  const [submission, setSubmission] =
    useState<SearchSubmission>(INITIAL_SUBMISSION);
  const [page, setPage] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [identifierError, setIdentifierError] = useState<string | null>(null);

  const params: SearchParams = {
    type: submission.type,
    mode: submission.mode,
    criteria: submission.criteria,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  };

  const query = useCatalogSearch(params);
  const totalPages = query.data
    ? Math.max(1, Math.ceil(query.data.total / query.data.pageSize))
    : 1;

  function search(next: SearchSubmission) {
    setSubmission(next);
    setPage(1);
  }

  function open(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const id = normalizeDatasetId(identifier);
      setIdentifierError(null);
      navigate(`/marketplace/${id}`);
    } catch (caught) {
      setIdentifierError(
        caught instanceof Error ? caught.message : String(caught)
      );
    }
  }

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="font-display text-2xl font-bold uppercase tracking-[0.08em]">Marketplace</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Browse the active catalog or search it by standard metadata. Leave the
        fields empty to see everything available.
      </p>

      <div className="mt-6 rounded-lg border p-5">
        <CatalogSearchForm onSearch={search} />
      </div>

      <CatalogResults
        data={query.data}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        onPrevious={() => setPage((current) => Math.max(1, current - 1))}
        onNext={() =>
          setPage((current) => Math.min(totalPages, current + 1))
        }
      />

      <section
        aria-label="Open dataset by identifier"
        className="mt-10 rounded-lg border border-dashed p-5"
      >
        <h2 className="text-sm font-semibold">Open a dataset by identifier</h2>
        <form className="mt-3 flex flex-col gap-3" onSubmit={open}>
          <label className="text-sm font-medium" htmlFor="dataset-id">
            Dataset identifier
          </label>
          <input
            id="dataset-id"
            className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
            placeholder="0x… (64 hex characters)"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
          <div className="flex items-center gap-3">
            <Button type="submit" variant="outline">
              Open dataset
            </Button>
            <span className="text-xs text-muted-foreground">
              You can copy it from the seller&apos;s dataset list.
            </span>
          </div>
          {identifierError ? (
            <p role="alert" className="text-sm text-destructive">
              {identifierError}
            </p>
          ) : null}
        </form>
      </section>
    </main>
  );
}
