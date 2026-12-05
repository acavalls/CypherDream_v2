import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PublishDatasetForm from "./PublishDatasetForm";

const ID = `0x${"ab".repeat(32)}`;

function fill(id: string, price: string) {
  fireEvent.change(screen.getByLabelText("Dataset ID"), {
    target: { value: id },
  });
  fireEvent.change(screen.getByLabelText("Price (ETH)"), {
    target: { value: price },
  });
}

function submit(label = "Publish dataset") {
  fireEvent.click(screen.getByRole("button", { name: label }));
}

describe("PublishDatasetForm", () => {
  it("submits a valid genomics dataset with an exact price (A-23)", () => {
    const onSubmit = vi.fn();
    render(
      <PublishDatasetForm busy={false} onSubmit={onSubmit} />
    );
    fill(ID, "0.07");
    submit();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const value = onSubmit.mock.calls[0][0];
    expect(value.id).toBe(ID);
    expect(value.price).toBe("0.07");
    expect(value.metadata).toMatchObject({
      schemaVersion: "1.0",
      type: "genomics",
      format: "VCF",
      sex: { code: "female" },
    });
  });

  it("rejects an empty price (A-42)", () => {
    const onSubmit = vi.fn();
    render(<PublishDatasetForm busy={false} onSubmit={onSubmit} />);
    fill(ID, "");
    submit();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "Price cannot be empty."
    );
  });

  it("rejects more than 18 decimals", () => {
    const onSubmit = vi.fn();
    render(<PublishDatasetForm busy={false} onSubmit={onSubmit} />);
    fill(ID, "0.0000000000000000001");
    submit();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "Price cannot have more than 18 decimals."
    );
  });

  it("rejects an invalid identifier", () => {
    const onSubmit = vi.fn();
    render(<PublishDatasetForm busy={false} onSubmit={onSubmit} />);
    fill("0x1234", "1");
    submit();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "Dataset ID must be 0x followed by 64 hex characters."
    );
  });

  it("submits standard imaging metadata", () => {
    const onSubmit = vi.fn();
    render(<PublishDatasetForm busy={false} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Type"), {
      target: { value: "imaging" },
    });
    fill(ID, "1.5");
    submit();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].metadata).toMatchObject({
      schemaVersion: "1.0",
      type: "imaging",
      format: "DICOM",
      modality: { code: "XR" },
      anatomy: { code: "30021000" },
    });
  });

  it("prefills and labels the republish flow", () => {
    const onSubmit = vi.fn();
    render(
      <PublishDatasetForm
        busy={false}
        onSubmit={onSubmit}
        defaultDatasetId={ID}
        submitLabel="Republish dataset"
      />
    );
    expect(
      (screen.getByLabelText("Dataset ID") as HTMLInputElement).value
    ).toBe(ID);
    fireEvent.change(screen.getByLabelText("Price (ETH)"), {
      target: { value: "2" },
    });
    submit("Republish dataset");
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ id: ID, price: "2" })
    );
  });
});
