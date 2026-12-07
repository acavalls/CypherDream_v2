import { useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { useCatalogMutations } from "@/hooks/useCatalogMutations";
import { usePaused } from "@/hooks/usePaused";
import { useOutboxSync } from "@/hooks/useOutboxSync";
import { useDatasetPublishJob } from "@/hooks/useDatasetPublishJob";
import PublishDatasetForm from "@/components/catalog/PublishDatasetForm";
import DatasetUploadStep from "@/components/catalog/DatasetUploadStep";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type PublishStep = "upload" | "details";

export default function PublishDataset() {
  const session = useSession();
  const roles = useRoles();
  const { publish } = useCatalogMutations();
  const pause = usePaused();
  const blocked = pause.state !== "active";
  const job = useDatasetPublishJob();
  useOutboxSync();

  const [step, setStep] = useState<PublishStep>("upload");
  const [datasetId, setDatasetId] = useState("");

  const role = roles.data?.role;

  return (
    <main className="mx-auto max-w-3xl p-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold uppercase tracking-[0.08em]">Publish dataset</h1>
        <Link className="text-sm underline" to="/vendor/datasets">
          My datasets
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Publish a dataset with standard metadata and an exact price. The
        identifier belongs to the first seller that registers it.
      </p>

      {session.state !== "connected" ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {session.message ?? "Connect a wallet to publish."}
        </p>
      ) : roles.isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Reading roles…</p>
      ) : roles.isError ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Could not read roles: {String(roles.error)}
        </p>
      ) : role !== "vendor" ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Vendor access only. Ask an administrator to approve your vendor
          status.
        </p>
      ) : (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>
              {step === "upload" ? "Dataset file" : "Dataset details"}
            </CardTitle>
            <CardDescription>
              {step === "upload"
                ? "Step 1: select the file and a non-empty seed. It is encrypted, uploaded and anchored from your browser."
                : "Step 2: the dataset identifier comes from step 1 and is read-only. Price is converted to wei without floating point; zero is allowed."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {blocked ? (
              <p role="alert" className="mb-4 text-sm text-destructive">
                {pause.state === "paused"
                  ? "Market paused. Publishing on-chain is disabled until the owner unpauses."
                  : "Market status unknown. Publishing on-chain is disabled."}
              </p>
            ) : null}
            {step === "upload" ? (
              <DatasetUploadStep
                job={job}
                onComplete={(result) => {
                  setDatasetId(result.datasetId);
                  setStep("details");
                }}
              />
            ) : (
              <>
                <PublishDatasetForm
                  busy={publish.isPending || blocked}
                  error={publish.error ? publish.error.message : null}
                  defaultDatasetId={datasetId}
                  onSubmit={(value) => publish.mutate(value)}
                />
                {publish.isSuccess ? (
                  <p
                    role="status"
                    className="mt-4 text-sm text-muted-foreground"
                  >
                    Transaction sent ({publish.data.txHash}). The index will
                    sync automatically; follow it in{" "}
                    <Link className="underline" to="/vendor/datasets">
                      My datasets
                    </Link>
                    .
                  </p>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
