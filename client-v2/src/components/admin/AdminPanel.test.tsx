import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminPanel from "./AdminPanel";
import { usePermissions } from "@/hooks/usePermissions";

// FR-006/FR-008 (P13): requests are resolved BY IDENTITY and the list
// shown by the panel never presents duplicates (the contract guarantees
// uniqueness; the panel reflects it as is, without local copies mutated
// by index: A-43 has no anchor point).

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

describe("administration panel by identity (P13)", () => {
  it("shows each pending request exactly once (no duplicates)", () => {
    configure([A, B]);
    render(<AdminPanel />);
    expect(screen.getAllByText(A).length).toBe(1);
    expect(screen.getAllByText(B).length).toBe(1);
  });

  it("approve operates on the account ADDRESS, not on a position", () => {
    configure([A, B]);
    render(<AdminPanel />);
    fireEvent.click(screen.getAllByRole("button", { name: "Approve" })[0]);
    expect(approveRequest.mutate).toHaveBeenCalledWith([A]);
    fireEvent.click(screen.getAllByRole("button", { name: "Reject" })[1]);
    expect(rejectRequest.mutate).toHaveBeenCalledWith([B]);
  });

  it("empty list: clear message and no rows", () => {
    configure([]);
    render(<AdminPanel />);
    expect(screen.getByText("No pending requests.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });
});
