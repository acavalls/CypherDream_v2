import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PriceEditor from "./PriceEditor";

function renderEditor(onSave = vi.fn()) {
  render(
    <PriceEditor
      datasetId={`0x${"11".repeat(32)}`}
      currentPriceWei="70000000000000000"
      busy={false}
      onSave={onSave}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit price" }));
  return onSave;
}

describe("PriceEditor", () => {
  it("saves an exact price", () => {
    const onSave = renderEditor();
    const input = screen.getByLabelText("New price in ETH");
    expect((input as HTMLInputElement).value).toBe("0.07");
    fireEvent.change(input, { target: { value: "0.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith("0.5");
  });

  it("rejects an empty price (A-42)", () => {
    const onSave = renderEditor();
    fireEvent.change(screen.getByLabelText("New price in ETH"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "Price cannot be empty."
    );
  });

  it("rejects more than 18 decimals", () => {
    const onSave = renderEditor();
    fireEvent.change(screen.getByLabelText("New price in ETH"), {
      target: { value: "0.0000000000000000001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "Price cannot have more than 18 decimals."
    );
  });

  it("shows an external mutation error", () => {
    render(
      <PriceEditor
        datasetId={`0x${"11".repeat(32)}`}
        currentPriceWei="0"
        busy={false}
        error="Transaction reverted."
        onSave={vi.fn()}
      />
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Transaction reverted."
    );
  });
});
