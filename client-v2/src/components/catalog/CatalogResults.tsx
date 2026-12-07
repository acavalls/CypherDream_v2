import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type { IndexedDataset } from "@/lib/catalog-api";
import type { SearchResultPage } from "@/lib/catalog-search";
import { formatWeiToEth } from "@/lib/price";

export interface CatalogResultsProps {
  data: SearchResultPage | null | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

function priceLabel(priceWei: string): string {
  try {
    return `${formatWeiToEth(BigInt(priceWei))} ETH`;
  } catch {
    return `${priceWei} wei`;
  }
}

function display(value: unknown): string {
  if (value && typeof value === "object" && "display" in value) {
    const label = (value as { display?: unknown }).display;
    if (typeof label === "string") return label;
  }
  return "";
}

function describeMetadata(metadata: Record<string, unknown>): string {
  if (metadata.type === "genomics") {
    const parts = ["Genomics", String(metadata.format ?? "")];
    const sex = display(metadata.sex);
    if (sex) parts.push(sex);
    return parts.filter((part) => part.length > 0).join(" · ");
  }
  if (metadata.type === "imaging") {
    return ["Imaging", display(metadata.modality), display(metadata.anatomy)]
      .filter((part) => part.length > 0)
      .join(" · ");
  }
  return "Dataset";
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function ResultRow({ dataset }: { dataset: IndexedDataset }) {
  return (
    <li className="rounded-lg border p-4">
      <Link
        to={`/marketplace/${dataset.id}`}
        className="break-all font-mono text-xs text-primary underline-offset-4 hover:underline"
      >
        {dataset.id}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-medium">{priceLabel(dataset.priceWei)}</span>
        <span className="text-muted-foreground">
          {describeMetadata(dataset.metadata)}
        </span>
      </div>
      <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
        {dataset.owner}
      </p>
    </li>
  );
}

export default function CatalogResults({
  data,
  loading,
  error,
  onRetry,
  onPrevious,
  onNext,
}: CatalogResultsProps) {
  if (error) {
    return (
      <div className="mt-6 space-y-3">
        <p role="alert" className="text-sm text-destructive">
          Could not load the catalog: {errorMessage(error)}
        </p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <p className="mt-6 text-sm text-muted-foreground">
        {loading ? "Loading datasets…" : ""}
      </p>
    );
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const from = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.page * data.pageSize, data.total);

  return (
    <section aria-label="Catalog results" data-testid="catalog-results" className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {data.total} {data.total === 1 ? "dataset" : "datasets"}
        </span>
        <span>
          Page {data.page} of {totalPages}
        </span>
      </div>

      {data.items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No datasets match your search.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {data.items.map((dataset) => (
            <ResultRow key={dataset.id} dataset={dataset} />
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <Button
          variant="outline"
          disabled={data.page <= 1}
          onClick={onPrevious}
        >
          Previous
        </Button>
        <span className="text-xs text-muted-foreground">
          {from}–{to} of {data.total}
        </span>
        <Button
          variant="outline"
          disabled={data.page >= totalPages}
          onClick={onNext}
        >
          Next
        </Button>
      </div>
    </section>
  );
}
