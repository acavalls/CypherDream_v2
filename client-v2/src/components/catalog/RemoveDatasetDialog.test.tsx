import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RemoveDatasetDialog from "./RemoveDatasetDialog";

const ID = `0x${"11".repeat(32)}`;

describe("RemoveDatasetDialog", () => {
  it("requires explicit confirmation", () => {
    const onConfirm = vi.fn();
    render(
      <RemoveDatasetDialog
        datasetId={ID}
        busy={false}
        onConfirm={onConfirm}
      />
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm removal" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("can be cancelled without removing", () => {
    const onConfirm = vi.fn();
    render(
      <RemoveDatasetDialog
        datasetId={ID}
        busy={false}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("shows the revert error (P10, open purchases)", () => {
    render(
      <RemoveDatasetDialog
        datasetId={ID}
        busy={false}
        error="Transaction reverted: open purchases."
        onConfirm={vi.fn()}
      />
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Transaction reverted: open purchases."
    );
  });
});
