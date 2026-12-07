import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CatalogSearchForm from "./CatalogSearchForm";
import { GENOMICS_FORMATS } from "@/lib/catalog-metadata";

function renderForm(onSearch = vi.fn()) {
  render(<CatalogSearchForm onSearch={onSearch} />);
  return onSearch;
}

describe("CatalogSearchForm", () => {
  it("renders a single search form with genomics fields", () => {
    renderForm();
    expect(screen.getAllByTestId("catalog-search-form")).toHaveLength(1);
    expect(screen.getByLabelText("Type")).toBeTruthy();
    expect(screen.getByLabelText("Format")).toBeTruthy();
    expect(screen.getByLabelText("Sex")).toBeTruthy();
    expect(screen.getByLabelText("Age")).toBeTruthy();
    expect(screen.getByLabelText("Country")).toBeTruthy();
    expect(screen.getByLabelText("Owner address")).toBeTruthy();
  });

  it("offers exactly the closed genomics format list (RN-38)", () => {
    renderForm();
    const select = screen.getByLabelText("Format") as HTMLSelectElement;
    const values = Array.from(select.options)
      .map((option) => option.value)
      .filter((value) => value.length > 0);
    expect(values).toEqual([...GENOMICS_FORMATS]);
  });

  it("switches to imaging fields and clears previous criteria", () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Country"), {
      target: { value: "España" },
    });
    fireEvent.change(screen.getByLabelText("Type"), {
      target: { value: "imaging" },
    });
    expect(screen.queryByLabelText("Country")).toBeNull();
    expect(screen.getByLabelText("Modality")).toBeTruthy();
    expect(screen.getByLabelText("Anatomy")).toBeTruthy();
    expect(screen.getByLabelText("Device")).toBeTruthy();
    expect(screen.getByLabelText("Resolution")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Type"), {
      target: { value: "genomics" },
    });
    expect((screen.getByLabelText("Country") as HTMLInputElement).value).toBe(
      ""
    );
  });

  it("submits the filled criteria in total mode", () => {
    const onSearch = renderForm();
    fireEvent.change(screen.getByLabelText("Format"), {
      target: { value: "VCF" },
    });
    fireEvent.change(screen.getByLabelText("Country"), {
      target: { value: "España" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(onSearch).toHaveBeenCalledWith({
      type: "genomics",
      mode: "total",
      criteria: { format: "VCF", country: "España" },
    });
  });

  it("switches to partial mode with the checkbox", () => {
    const onSearch = renderForm();
    fireEvent.click(screen.getByLabelText("Partial match"));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(onSearch).toHaveBeenCalledWith({
      type: "genomics",
      mode: "partial",
      criteria: {},
    });
  });

  it("clears the criteria and searches the active catalog", () => {
    const onSearch = renderForm();
    fireEvent.change(screen.getByLabelText("Format"), {
      target: { value: "BAM" },
    });
    fireEvent.click(screen.getByLabelText("Partial match"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect((screen.getByLabelText("Format") as HTMLSelectElement).value).toBe(
      ""
    );
    expect(onSearch).toHaveBeenCalledWith({
      type: "genomics",
      mode: "total",
      criteria: {},
    });
  });
});
