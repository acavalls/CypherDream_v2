import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { SellerDataset } from "@/hooks/useSellerDatasets";
import type { DatasetMetadata } from "@/lib/catalog-metadata";
import { formatWeiToEth } from "@/lib/price";
import IndexSyncBadge from "./IndexSyncBadge";
import PriceEditor from "./PriceEditor";
import RemoveDatasetDialog from "./RemoveDatasetDialog";
import PublishDatasetForm, { type PublishFormValue } from "./PublishDatasetForm";

export interface SellerDatasetListProps {
  datasets: SellerDataset[];
  busy: boolean;
  priceError?: string | null;
  removeError?: string | null;
  republishError?: string | null;
  onUpdatePrice: (id: string, price: string) => void;
  onRemove: (id: string) => void;
  onRepublish: (value: PublishFormValue) => void;
}

function priceLabel(priceWei: string): string {
  try {
    return `${formatWeiToEth(BigInt(priceWei))} ETH`;
  } catch {
    return `${priceWei} wei`;
  }
}

function describeMetadata(metadata: DatasetMetadata | null): string {
  if (!metadata) return "Metadata pending";
  if (metadata.type === "genomics") {
    return `Genomics · ${metadata.format} · ${metadata.sex.display}`;
  }
  return `Imaging · ${metadata.modality.display} · ${metadata.anatomy.display}`;
}

export default function SellerDatasetList({
  datasets,
  busy,
  priceError,
  removeError,
  republishError,
  onUpdatePrice,
  onRemove,
  onRepublish,
}: SellerDatasetListProps) {
  const [republishId, setRepublishId] = useState<string | null>(null);

  return (
    <ul className="space-y-3">
      {datasets.map((dataset) => (
        <li key={dataset.id} className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all rounded bg-muted px-2 py-1 text-xs">
              {dataset.id}
            </code>
            <IndexSyncBadge
              state={dataset.indexState}
              message={dataset.indexError}
            />
            <span className="text-xs font-medium text-muted-foreground">
              {dataset.active ? "Active" : "Retired"}
            </span>
          </div>

          <p className="mt-2 text-sm font-medium">{priceLabel(dataset.priceWei)}</p>
          <p className="text-sm text-muted-foreground">
            {describeMetadata(dataset.metadata)}
          </p>
          {dataset.indexError ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              Index unavailable: {dataset.indexError}
            </p>
          ) : null}

          <div className="mt-3">
            {dataset.active ? (
              <div className="space-y-3">
                <PriceEditor
                  datasetId={dataset.id}
                  currentPriceWei={dataset.priceWei}
                  busy={busy}
                  error={priceError}
                  onSave={(price) => onUpdatePrice(dataset.id, price)}
                />
                <RemoveDatasetDialog
                  datasetId={dataset.id}
                  busy={busy}
                  error={removeError}
                  onConfirm={() => onRemove(dataset.id)}
                />
              </div>
            ) : republishId === dataset.id ? (
              <div className="space-y-3">
                <PublishDatasetForm
                  defaultDatasetId={dataset.id}
                  submitLabel="Republish dataset"
                  busy={busy}
                  error={republishError}
                  onSubmit={(value) => {
                    setRepublishId(null);
                    onRepublish(value);
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setRepublishId(null)}
                >
                  Cancel republish
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setRepublishId(dataset.id)}
              >
                Republish
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
