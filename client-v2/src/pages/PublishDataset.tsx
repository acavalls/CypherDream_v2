import { Link } from "react-router-dom";
import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { useCatalogMutations } from "@/hooks/useCatalogMutations";
import { useOutboxSync } from "@/hooks/useOutboxSync";
import PublishDatasetForm from "@/components/catalog/PublishDatasetForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PublishDataset() {
  const session = useSession();
  const roles = useRoles();
  const { publish } = useCatalogMutations();
  useOutboxSync();

  const role = roles.data?.role;

  return (
    <main className="mx-auto max-w-3xl p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Publish dataset</h1>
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
            <CardTitle>Dataset details</CardTitle>
            <CardDescription>
              Price is converted to wei without floating point; zero is allowed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublishDatasetForm
              busy={publish.isPending}
              error={publish.error ? publish.error.message : null}
              onSubmit={(value) => publish.mutate(value)}
            />
            {publish.isSuccess ? (
              <p role="status" className="mt-4 text-sm text-muted-foreground">
                Transaction sent ({publish.data.txHash}). The index will sync
                automatically; follow it in{" "}
                <Link className="underline" to="/vendor/datasets">
                  My datasets
                </Link>
                .
              </p>
            ) : null}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
