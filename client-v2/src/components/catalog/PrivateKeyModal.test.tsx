import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PrivateKeyModal from "./PrivateKeyModal";

const PRIVATE_KEY = `0x${"99".repeat(32)}`;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PrivateKeyModal (S-05 US5, A-27/A-14)", () => {
  it("renders only under a single open condition", () => {
    const { rerender } = render(
      <PrivateKeyModal open={false} onSubmit={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(
      <PrivateKeyModal open={true} onSubmit={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("uses the private key only in memory and clears the field", () => {
    const onSubmit = vi.fn();
    render(
      <PrivateKeyModal open={true} onSubmit={onSubmit} onCancel={vi.fn()} />
    );

    const input = screen.getByLabelText("Private key") as HTMLInputElement;
    const submit = screen.getByRole("button", {
      name: "Decrypt and download",
    }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.change(input, { target: { value: PRIVATE_KEY } });
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);

    expect(onSubmit).toHaveBeenCalledWith(PRIVATE_KEY);
    expect(input.value).toBe("");
    expect(localStorage.length).toBe(0);
  });

  it("never logs the private key", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    render(
      <PrivateKeyModal open={true} onSubmit={vi.fn()} onCancel={vi.fn()} />
    );

    fireEvent.change(screen.getByLabelText("Private key"), {
      target: { value: PRIVATE_KEY },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Decrypt and download" })
    );

    for (const spy of [log, info, debug]) {
      expect(spy).not.toHaveBeenCalledWith(
        expect.stringContaining(PRIVATE_KEY)
      );
    }
  });

  it("shows the decrypt error visibly", () => {
    render(
      <PrivateKeyModal
        open={true}
        error="Wrong key or corrupted data."
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByRole("alert").textContent).toMatch(/wrong key/i);
  });

  it("shows the busy state and can be cancelled", () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <PrivateKeyModal
        open={true}
        busy={true}
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />
    );
    const submit = screen.getByRole("button", {
      name: "Decrypting…",
    }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    rerender(
      <PrivateKeyModal
        open={true}
        busy={false}
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
