import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useDeliverKeys", () => ({ useDeliverKeys: vi.fn() }));

import { useDeliverKeys } from "@/hooks/useDeliverKeys";
import DeliverKeysDialog from "./DeliverKeysDialog";

const ID = `0x${"11".repeat(32)}`;
const BUYER = `0x${"cd".repeat(20)}`;

function mutation(overrides: Record<string, unknown> = {}) {
  return {
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    ...overrides,
  } as unknown as ReturnType<typeof useDeliverKeys>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useDeliverKeys).mockReturnValue(mutation());
});

describe("DeliverKeysDialog (S-05 US1, A-14)", () => {
  it("requires both the IV and the key before sending", () => {
    const mutate = vi.fn();
    vi.mocked(useDeliverKeys).mockReturnValue(mutation({ mutate }));
    render(
      <DeliverKeysDialog datasetId={ID} buyer={BUYER} delivered={false} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Deliver keys" }));
    expect(screen.getByRole("dialog")).toBeTruthy();

    const submit = screen.getByRole("button", { name: "Send delivery" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("IV (hex)"), {
      target: { value: "00".repeat(16) },
    });
    fireEvent.change(screen.getByLabelText("Key (hex)"), {
      target: { value: "11".repeat(32) },
    });
    expect((submit as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(submit);
    expect(mutate).toHaveBeenCalledWith({
      id: ID,
      buyer: BUYER,
      ivHex: "00".repeat(16),
      keyHex: "11".repeat(32),
    });
  });

  it("does not offer a second delivery once delivered (RN-24)", () => {
    render(
      <DeliverKeysDialog datasetId={ID} buyer={BUYER} delivered={true} />
    );
    expect(screen.getByText(/keys already delivered/i)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the sending state", () => {
    const view = render(
      <DeliverKeysDialog datasetId={ID} buyer={BUYER} delivered={false} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Deliver keys" }));
    vi.mocked(useDeliverKeys).mockReturnValue(mutation({ isPending: true }));
    view.rerender(
      <DeliverKeysDialog datasetId={ID} buyer={BUYER} delivered={false} />
    );
    const submit = screen.getByRole("button", { name: "Sending…" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the missing-public-key guard as a visible error", () => {
    vi.mocked(useDeliverKeys).mockReturnValue(
      mutation({
        isError: true,
        error: new Error("The buyer has not registered a public key yet."),
      })
    );
    render(
      <DeliverKeysDialog datasetId={ID} buyer={BUYER} delivered={false} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Deliver keys" }));
    expect(screen.getByRole("alert").textContent).toMatch(/public key/i);
  });

  it("confirms a successful delivery", () => {
    vi.mocked(useDeliverKeys).mockReturnValue(mutation({ isSuccess: true }));
    render(
      <DeliverKeysDialog datasetId={ID} buyer={BUYER} delivered={false} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Deliver keys" }));
    expect(screen.getByText(/keys delivered/i)).toBeTruthy();
  });
});
