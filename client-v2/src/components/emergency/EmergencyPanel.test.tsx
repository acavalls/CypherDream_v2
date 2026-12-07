import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePaused", () => ({ usePaused: vi.fn() }));
vi.mock("@/hooks/useEmergency", () => ({ useEmergency: vi.fn() }));

import { usePaused } from "@/hooks/usePaused";
import { useEmergency } from "@/hooks/useEmergency";
import EmergencyPanel from "./EmergencyPanel";

function snapshot(overrides: Record<string, unknown> = {}) {
  return {
    state: "active",
    paused: false,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof usePaused>;
}

function emergency(overrides: Record<string, unknown> = {}) {
  return {
    pause: {
      mutate: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
    unpause: {
      mutate: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
    ...overrides,
  } as unknown as ReturnType<typeof useEmergency>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(usePaused).mockReturnValue(snapshot());
  vi.mocked(useEmergency).mockReturnValue(emergency());
});

describe("EmergencyPanel (S-09, P11)", () => {
  it("offers Pause while the market is active", () => {
    render(<EmergencyPanel />);
    expect(screen.getByText("Active")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Pause" }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(
      (screen.getByRole("button", { name: "Unpause" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("offers Unpause while the market is paused", () => {
    vi.mocked(usePaused).mockReturnValue(
      snapshot({ state: "paused", paused: true })
    );
    render(<EmergencyPanel />);
    expect(screen.getByText("Paused")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Pause" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Unpause" }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
  });

  it("disables both controls when the state is unknown", () => {
    vi.mocked(usePaused).mockReturnValue(
      snapshot({ state: "unknown", paused: undefined })
    );
    render(<EmergencyPanel />);
    expect(
      (screen.getByRole("button", { name: "Pause" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Unpause" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain(
      "pause state could not be read"
    );
  });

  it("triggers the pause mutation", () => {
    const mutate = vi.fn();
    vi.mocked(useEmergency).mockReturnValue(
      emergency({ pause: { mutate, isPending: false, isError: false, error: null } })
    );
    render(<EmergencyPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(mutate).toHaveBeenCalledTimes(1);
  });
});
