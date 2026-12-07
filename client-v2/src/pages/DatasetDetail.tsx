import { useParams } from "react-router-dom";
import { useDatasetView } from "@/hooks/useDatasetView";
import { formatWeiToEth } from "@/lib/price";
import PurchasePanel from "@/components/catalog/PurchasePanel";

// S-03 dataset detail and purchase entry point. In this phase the buyer
// reaches it by identifier; the S-06 searcher will link here.

function MetadataList({ metadata }: { metadata: Record<string, unknown> }) {
  const entries = Object.entries(metadata).filter(
    ([, value]) =>
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
  );
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No standard metadata indexed yet.
      </p>
    );
  }
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="font-medium">{key}</dt>
          <dd className="text-muted-foreground">{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function DatasetDetail() {
  const { id: rawId } = useParams<{ id: string }>();
  const view = useDatasetView(rawId ?? "");

  if (view.idError) {
    return (
      <main className="mx-auto max-w-3xl p-8">
        <h1 className="font-display text-2xl font-bold uppercase tracking-[0.08em]">Dataset</h1>
        <p role="alert" className="mt-4 text-sm text-destructive">
          Invalid dataset identifier: {view.idError}
        </p>
      </main>
    );
  }

  const priceWei =
    view.chain?.priceWei ??
    (view.index ? BigInt(view.index.priceWei) : null);

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="font-display text-2xl font-bold uppercase tracking-[0.08em]">Dataset</h1>
      <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
        {view.id ?? rawId}
      </p>

      {view.error ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Could not read the dataset: {String(view.error)}
        </p>
      ) : null}

      <section className="mt-6 space-y-4 rounded-lg border p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Details</h2>
          {view.chain ? (
            <span
              className="rounded-full border px-2 py-0.5 text-xs"
              data-active={view.chain.active}
            >
              {view.chain.active ? "Active" : "Retired"}
            </span>
          ) : null}
        </div>

        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
          <div className="contents">
            <dt className="font-medium">Owner</dt>
            <dd className="break-all text-muted-foreground">
              {view.chain?.owner ?? "—"}
            </dd>
          </div>
          <div className="contents">
            <dt className="font-medium">Price</dt>
            <dd className="text-muted-foreground">
              {priceWei === null ? "—" : `${formatWeiToEth(priceWei)} ETH`}
            </dd>
          </div>
        </dl>

        {view.index ? <MetadataList metadata={view.index.metadata} /> : null}
      </section>

      <PurchasePanel
        id={view.id ?? rawId ?? ""}
        index={view.index}
        chain={view.chain}
        consistency={view.consistency}
        loading={view.indexLoading || view.chainLoading}
      />
    </main>
  );
}
