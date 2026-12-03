import { useSesion } from "@/sesion";
import { useRoles } from "@/hooks/useRoles";
import { useSolicitudes } from "@/hooks/useSolicitudes";
import AdminPanel from "@/components/admin/AdminPanel";
import { Button } from "@/components/ui/button";

// Perfil con vista ÚNICA por rol (FR-011): con P24 el doble rol
// admin+vendedor es imposible on-chain, así que la precedencia
// accidental del legado (Profile.js:13-32, A-41) ya no puede ocurrir.

function ModoLectura({ mensaje }: { mensaje: string }) {
  return (
    <p role="alert" className="mt-4 text-sm text-destructive">
      {mensaje}
    </p>
  );
}

function VistaVendedor() {
  return (
    <p className="mt-4 text-muted-foreground">
      Vista de vendedor: la operativa de catálogo llega en la Fase 3 (S-02).
    </p>
  );
}

function VistaComprador() {
  const { solicitarVendedor } = useSolicitudes();
  return (
    <div className="mt-4 space-y-2">
      <p className="text-muted-foreground">
        Vista de comprador: la operativa de compra llega en la Fase 4 (S-03).
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={solicitarVendedor.isPending}
        onClick={() => solicitarVendedor.mutate([])}
      >
        Solicitar ser vendedor
      </Button>
      {solicitarVendedor.isError ? (
        <p role="alert" className="text-sm text-destructive">
          La solicitud falló: {String(solicitarVendedor.error)}
        </p>
      ) : null}
      {solicitarVendedor.isSuccess ? (
        <p className="text-sm text-muted-foreground">
          Solicitud enviada: queda pendiente de resolución por identidad.
        </p>
      ) : null}
    </div>
  );
}

export default function Profile() {
  const sesion = useSesion();
  const roles = useRoles();

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {sesion.cuenta
          ? `Conectado como ${sesion.cuenta}`
          : "Sesión de cartera no activa (modo lectura)."}
      </p>

      {sesion.estado === "sin-cartera" ||
      sesion.estado === "permiso-rechazado" ||
      sesion.estado === "red-incorrecta" ? (
        <ModoLectura mensaje={sesion.mensaje ?? "Cartera no conectada."} />
      ) : null}

      {sesion.estado === "conectada" && roles.isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Leyendo roles…</p>
      ) : null}

      {sesion.estado === "conectada" && roles.isError ? (
        <ModoLectura
          mensaje={`No se pudieron leer los roles del contrato: ${String(roles.error)}`}
        />
      ) : null}

      {sesion.estado === "conectada" && roles.data ? (
        roles.data.rol === "admin" ? (
          <div className="mt-6">
            <AdminPanel />
          </div>
        ) : roles.data.rol === "vendedor" ? (
          <VistaVendedor />
        ) : (
          <VistaComprador />
        )
      ) : null}
    </main>
  );
}
