import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminPanel from "./AdminPanel";
import { useSolicitudes } from "@/hooks/useSolicitudes";

// FR-006/FR-008 (P13): las solicitudes se resuelven POR IDENTIDAD y la
// lista que muestra el panel nunca presenta duplicados (el contrato
// garantiza la unicidad; el panel la refleja tal cual, sin copias
// locales mutadas por índice: A-43 sin punto de anclaje).

vi.mock("@/hooks/useSolicitudes", () => ({
  useSolicitudes: vi.fn(),
}));

const aprobarSolicitud = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const rechazarSolicitud = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const darAltaAdmin = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const darBajaAdmin = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const darBajaVendedor = { mutate: vi.fn(), isPending: false, isError: false, error: null };

const A = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

function configurar(solicitudes: string[]) {
  vi.mocked(useSolicitudes).mockReturnValue({
    solicitudes,
    cargando: false,
    error: null,
    aprobarSolicitud,
    rechazarSolicitud,
    darAltaAdmin,
    darBajaAdmin,
    darBajaVendedor,
    solicitarVendedor: { mutate: vi.fn(), isPending: false, isError: false, error: null, isSuccess: false },
  } as unknown as ReturnType<typeof useSolicitudes>);
}

describe("panel de administración por identidad (P13)", () => {
  it("muestra cada solicitud pendiente exactamente una vez (sin duplicados)", () => {
    configurar([A, B]);
    render(<AdminPanel />);
    expect(screen.getAllByText(A).length).toBe(1);
    expect(screen.getAllByText(B).length).toBe(1);
  });

  it("aprobar opera sobre la DIRECCIÓN de la cuenta, no sobre una posición", () => {
    configurar([A, B]);
    render(<AdminPanel />);
    fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);
    expect(aprobarSolicitud.mutate).toHaveBeenCalledWith([A]);
    fireEvent.click(screen.getAllByRole("button", { name: "Rechazar" })[1]);
    expect(rechazarSolicitud.mutate).toHaveBeenCalledWith([B]);
  });

  it("lista vacía: mensaje claro y sin filas", () => {
    configurar([]);
    render(<AdminPanel />);
    expect(screen.getByText("No hay solicitudes pendientes.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
  });
});
