import { useState, FormEvent } from "react";
import { isAddress } from "ethers";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { usePermissions } from "@/hooks/usePermissions";

// Panel de administración (equivalente al Admin legado, Admin.js:120-217,
// con la operativa POR IDENTIDAD de la Fase 1, FR-002..FR-009):
//  - alta/baja de administradores (inputs con validación de dirección)
//  - solicitudes de vendedor: aprobar/rechazar POR IDENTIDAD
//  - baja de vendedor con inventario vacío
// Sin modal de fees: el cobro de comisiones es S-04 (Fase 5).
// Los mensajes de resultado son en línea (sin dependencias nuevas).

function Notice({ text, kind }: { text: string; kind: "error" | "info" }) {
  return (
    <p
      role="alert"
      className={
        kind === "error"
          ? "mt-2 text-sm text-destructive"
          : "mt-2 text-sm text-muted-foreground"
      }
    >
      {text}
    </p>
  );
}

function AddressField({
  label,
  actionLabel,
  busy,
  onSubmit,
}: {
  label: string;
  actionLabel: string;
  busy: boolean;
  onSubmit: (address: string) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const address = value.trim();
    if (!isAddress(address)) {
      setError("Introduce una dirección válida (0x…, 40 dígitos hexadecimales).");
      return;
    }
    setError(null);
    onSubmit(address);
  }

  return (
    <form onSubmit={submit}>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-2 flex gap-2">
        <input
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm placeholder:text-muted-foreground"
          placeholder="0x453439b…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={label}
        />
        <Button type="submit" disabled={busy}>
          {actionLabel}
        </Button>
      </div>
      {error ? <Notice text={error} kind="error" /> : null}
    </form>
  );
}

export default function AdminPanel() {
  const {
    pendingRequests,
    loading,
    approveRequest,
    rejectRequest,
    addAdmin,
    removeAdmin,
    removeVendor,
  } = usePermissions();

  const busy =
    approveRequest.isPending ||
    rejectRequest.isPending ||
    addAdmin.isPending ||
    removeAdmin.isPending ||
    removeVendor.isPending;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Solicitudes de vendedor</CardTitle>
          <CardDescription>
            Aprobación y rechazo por identidad: cada cuenta pendiente aparece
            como mucho una vez (P13, sin duplicados ni zombis).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Cargando solicitudes…</p>
          ) : pendingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay solicitudes pendientes.
            </p>
          ) : (
            <ul className="space-y-2">
              {pendingRequests.map((address) => (
                <li key={address} className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs">
                    {address}
                  </code>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => approveRequest.mutate([address])}
                  >
                    Aprobar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => rejectRequest.mutate([address])}
                  >
                    Rechazar
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {approveRequest.isError ? (
            <Notice
              text={`La aprobación falló: ${String(approveRequest.error)}`}
              kind="error"
            />
          ) : null}
          {rejectRequest.isError ? (
            <Notice
              text={`El rechazo falló: ${String(rejectRequest.error)}`}
              kind="error"
            />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Administradores</CardTitle>
          <CardDescription>
            El alta es potestad de cualquier administrador; la baja, solo del
            propietario (RN-02/RN-03). Un vendedor no puede ser nombrado
            admin (P24).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AddressField
            label="Dar de alta como administrador"
            actionLabel="Alta"
            busy={busy}
            onSubmit={(d) => addAdmin.mutate([d])}
          />
          {addAdmin.isError ? (
            <Notice text={`El alta falló: ${String(addAdmin.error)}`} kind="error" />
          ) : null}
          <AddressField
            label="Dar de baja como administrador"
            actionLabel="Baja"
            busy={busy}
            onSubmit={(d) => removeAdmin.mutate([d])}
          />
          {removeAdmin.isError ? (
            <Notice text={`La baja falló: ${String(removeAdmin.error)}`} kind="error" />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Baja de vendedor</CardTitle>
          <CardDescription>
            Exige inventario vacío (RN-05): la operación revierte en caso
            contrario.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddressField
            label="Dar de baja la condición de vendedor"
            actionLabel="Baja"
            busy={busy}
            onSubmit={(d) => removeVendor.mutate([d])}
          />
          {removeVendor.isError ? (
            <Notice
              text={`La baja de vendedor falló: ${String(removeVendor.error)}`}
              kind="error"
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
