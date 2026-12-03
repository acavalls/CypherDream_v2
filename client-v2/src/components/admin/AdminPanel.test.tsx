import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminPanel from "./AdminPanel";
import { usePermissions } from "@/hooks/usePermissions";

// FR-006/FR-008 (P13): las solicitudes se resuelven POR IDENTIDAD y la
// lista que muestra el panel nunca presenta duplicados (el contrato
// garantiza la unicidad; el panel la refleja tal cual, sin copias
// locales mutadas por índice: A-43 sin punto de anclaje).

vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: vi.fn(),
}));

const approveRequest = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const rejectRequest = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const addAdmin = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const removeAdmin = { mutate: vi.fn(), isPending: false, isError: false, error: null };
const removeVendor = { mutate: vi.fn(), isPending: false, isError: false, error: null };

const A = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

function configure(pendingRequests: string[]) {
  vi.mocked(usePermissions).mockReturnValue({
    pendingRequests,
    loading: false,
    error: null,
    approveRequest,
    rejectRequest,
    addAdmin,
    removeAdmin,
    removeVendor,
    requestVendorRole: { mutate: vi.fn(), isPending: false, isError: false, error: null, isSuccess: false },
  } as unknown as ReturnType<typeof usePermissions>);
}

describe("panel de administración por identidad (P13)", () => {
  it("muestra cada solicitud pendiente exactamente una vez (sin duplicados)", () => {
    configure([A, B]);
    render(<AdminPanel />);
    expect(screen.getAllByText(A).length).toBe(1);
    expect(screen.getAllByText(B).length).toBe(1);
  });

  it("aprobar opera sobre la DIRECCIÓN de la cuenta, no sobre una posición", () => {
    configure([A, B]);
    render(<AdminPanel />);
    fireEvent.click(screen.getAllByRole("button", { name: "Aprobar" })[0]);
    expect(approveRequest.mutate).toHaveBeenCalledWith([A]);
    fireEvent.click(screen.getAllByRole("button", { name: "Rechazar" })[1]);
    expect(rejectRequest.mutate).toHaveBeenCalledWith([B]);
  });

  it("lista vacía: mensaje claro y sin filas", () => {
    configure([]);
    render(<AdminPanel />);
    expect(screen.getByText("No hay solicitudes pendientes.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
  });
});
