import { Link } from "react-router-dom";
import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { useSellerDatasets } from "@/hooks/useSellerDatasets";
import { useCatalogMutations } from "@/hooks/useCatalogMutations";
import { useOutboxSync } from "@/hooks/useOutboxSync";
import SellerDatasetList from "@/components/catalog/SellerDatasetList";

export default function MyDatasets() {
  const session = useSession();
  const roles = useRoles();
  const { updatePrice, remove, republish } = useCatalogMutations();
  useOutboxSync();
  const role = roles.data?.role;
  const seller = useSellerDatasets(role === "vendor" ? session.account : null);

  const busy =
    updatePrice.isPending || remove.isPending || republish.isPending;

  return (
    <main className="mx-auto max-w-3xl p-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold uppercase tracking-[0.08em]">My datasets</h1>
        <Link className="text-sm underline" to="/vendor/publish">
          Publish dataset
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Active and retired datasets owned by this account, with their index
        synchronization status.
      </p>

      {session.state !== "connected" ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {session.message ?? "Connect a wallet to manage your datasets."}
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
      ) : seller.loading ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Reading datasets…
        </p>
      ) : seller.error ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Could not read datasets: {String(seller.error)}
        </p>
      ) : seller.datasets.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No datasets yet. Publish your first dataset to see it here.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            {seller.active.length} active · {seller.retired.length} retired
          </p>
          <SellerDatasetList
            datasets={seller.datasets}
            busy={busy}
            priceError={updatePrice.error ? updatePrice.error.message : null}
            removeError={remove.error ? remove.error.message : null}
            republishError={
              republish.error ? republish.error.message : null
            }
            onUpdatePrice={(id, price) => updatePrice.mutate({ id, price })}
            onRemove={(id) => remove.mutate({ id })}
            onRepublish={(value) => republish.mutate(value)}
          />
        </div>
      )}
    </main>
  );
}
