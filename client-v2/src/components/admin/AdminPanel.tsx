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
import { useSolicitudes } from "@/hooks/useSolicitudes";

// Panel de administración (equivalente al Admin legado, Admin.js:120-217,
// con la operativa POR IDENTIDAD de la Fase 1, FR-002..FR-009):
//  - alta/baja de administradores (inputs con validación de dirección)
//  - solicitudes de vendedor: aprobar/rechazar POR IDENTIDAD
//  - baja de vendedor con inventario vacío
// Sin modal de fees: el cobro de comisiones es S-04 (Fase 5).
// Los mensajes de resultado son en línea (sin dependencias nuevas).

function Aviso({ texto, tipo }: { texto: string; tipo: "error" | "info" }) {
  return (
    <p
      role="alert"
      className={
        tipo === "error"
          ? "mt-2 text-sm text-destructive"
          : "mt-2 text-sm text-muted-foreground"
      }
    >
      {texto}
    </p>
  );
}

function CampoDireccion({
  etiqueta,
  boton,
  ocupado,
  onEnviar,
}: {
  etiqueta: string;
  boton: string;
  ocupado: boolean;
  onEnviar: (direccion: string) => void;
}) {
  const [valor, setValor] = useState("");
  const [error, setError] = useState<string | null>(null);

  function enviar(e: FormEvent) {
    e.preventDefault();
    const direccion = valor.trim();
    if (!isAddress(direccion)) {
      setError("Introduce una dirección válida (0x…, 40 dígitos hexadecimales).");
      return;
    }
    setError(null);
    onEnviar(direccion);
  }

  return (
    <form onSubmit={enviar}>
      <p className="text-sm font-medium">{etiqueta}</p>
      <div className="mt-2 flex gap-2">
        <input
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm placeholder:text-muted-foreground"
          placeholder="0x453439b…"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          aria-label={etiqueta}
        />
        <Button type="submit" disabled={ocupado}>
          {boton}
        </Button>
      </div>
      {error ? <Aviso texto={error} tipo="error" /> : null}
    </form>
  );
}

export default function AdminPanel() {
  const {
    solicitudes,
    cargando,
    aprobarSolicitud,
    rechazarSolicitud,
    darAltaAdmin,
    darBajaAdmin,
    darBajaVendedor,
  } = useSolicitudes();

  const ocupado =
    aprobarSolicitud.isPending ||
    rechazarSolicitud.isPending ||
    darAltaAdmin.isPending ||
    darBajaAdmin.isPending ||
    darBajaVendedor.isPending;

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
          {cargando ? (
            <p className="text-sm text-muted-foreground">Cargando solicitudes…</p>
          ) : solicitudes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay solicitudes pendientes.
            </p>
          ) : (
            <ul className="space-y-2">
              {solicitudes.map((direccion) => (
                <li key={direccion} className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs">
                    {direccion}
                  </code>
                  <Button
                    size="sm"
                    disabled={ocupado}
                    onClick={() => aprobarSolicitud.mutate([direccion])}
                  >
                    Aprobar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ocupado}
                    onClick={() => rechazarSolicitud.mutate([direccion])}
                  >
                    Rechazar
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {aprobarSolicitud.isError ? (
            <Aviso
              texto={`La aprobación falló: ${String(aprobarSolicitud.error)}`}
              tipo="error"
            />
          ) : null}
          {rechazarSolicitud.isError ? (
            <Aviso
              texto={`El rechazo falló: ${String(rechazarSolicitud.error)}`}
              tipo="error"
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
          <CampoDireccion
            etiqueta="Dar de alta como administrador"
            boton="Alta"
            ocupado={ocupado}
            onEnviar={(d) => darAltaAdmin.mutate([d])}
          />
          {darAltaAdmin.isError ? (
            <Aviso texto={`El alta falló: ${String(darAltaAdmin.error)}`} tipo="error" />
          ) : null}
          <CampoDireccion
            etiqueta="Dar de baja como administrador"
            boton="Baja"
            ocupado={ocupado}
            onEnviar={(d) => darBajaAdmin.mutate([d])}
          />
          {darBajaAdmin.isError ? (
            <Aviso texto={`La baja falló: ${String(darBajaAdmin.error)}`} tipo="error" />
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
          <CampoDireccion
            etiqueta="Dar de baja la condición de vendedor"
            boton="Baja"
            ocupado={ocupado}
            onEnviar={(d) => darBajaVendedor.mutate([d])}
          />
          {darBajaVendedor.isError ? (
            <Aviso
              texto={`La baja de vendedor falló: ${String(darBajaVendedor.error)}`}
              tipo="error"
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
