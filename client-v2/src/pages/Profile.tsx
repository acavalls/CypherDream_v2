import { useSession } from "@/session";
import { useRoles } from "@/hooks/useRoles";
import { usePermissions } from "@/hooks/usePermissions";
import AdminPanel from "@/components/admin/AdminPanel";
import { Button } from "@/components/ui/button";

// Perfil con vista ÚNICA por rol (FR-011): con P24 el doble rol
// admin+vendedor es imposible on-chain, así que la precedencia
// accidental del legado (Profile.js:13-32, A-41) ya no puede ocurrir.

function ReadOnlyNotice({ message }: { message: string }) {
  return (
    <p role="alert" className="mt-4 text-sm text-destructive">
      {message}
    </p>
  );
}

function VendorView() {
  return (
    <p className="mt-4 text-muted-foreground">
      Vista de vendedor: la operativa de catálogo llega en la Fase 3 (S-02).
    </p>
  );
}

function BuyerView() {
  const { requestVendorRole } = usePermissions();
  return (
    <div className="mt-4 space-y-2">
      <p className="text-muted-foreground">
        Vista de comprador: la operativa de compra llega en la Fase 4 (S-03).
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={requestVendorRole.isPending}
        onClick={() => requestVendorRole.mutate([])}
      >
        Solicitar ser vendedor
      </Button>
      {requestVendorRole.isError ? (
        <p role="alert" className="text-sm text-destructive">
          La solicitud falló: {String(requestVendorRole.error)}
        </p>
      ) : null}
      {requestVendorRole.isSuccess ? (
        <p className="text-sm text-muted-foreground">
          Solicitud enviada: queda pendiente de resolución por identidad.
        </p>
      ) : null}
    </div>
  );
}

export default function Profile() {
  const session = useSession();
  const roles = useRoles();

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {session.account
          ? `Conectado como ${session.account}`
          : "Sesión de cartera no activa (modo lectura)."}
      </p>

      {session.state === "no-wallet" ||
      session.state === "permission-rejected" ||
      session.state === "wrong-network" ? (
        <ReadOnlyNotice message={session.message ?? "Cartera no conectada."} />
      ) : null}

      {session.state === "connected" && roles.isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Leyendo roles…</p>
      ) : null}

      {session.state === "connected" && roles.isError ? (
        <ReadOnlyNotice
          message={`No se pudieron leer los roles del contrato: ${String(roles.error)}`}
        />
      ) : null}

      {session.state === "connected" && roles.data ? (
        roles.data.role === "admin" ? (
          <div className="mt-6">
            <AdminPanel />
          </div>
        ) : roles.data.role === "vendor" ? (
          <VendorView />
        ) : (
          <BuyerView />
        )
      ) : null}
    </main>
  );
}
