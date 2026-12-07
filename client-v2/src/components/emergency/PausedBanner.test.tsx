import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePaused", () => ({ usePaused: vi.fn() }));

import { usePaused } from "@/hooks/usePaused";
import PausedBanner from "./PausedBanner";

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

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PausedBanner (S-09, FR-008)", () => {
  it("stays hidden while the market is active", () => {
    vi.mocked(usePaused).mockReturnValue(snapshot());
    render(<PausedBanner />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the global notice while the market is paused", () => {
    vi.mocked(usePaused).mockReturnValue(
      snapshot({ state: "paused", paused: true })
    );
    render(<PausedBanner />);
    expect(screen.getByRole("alert").textContent).toContain("Market paused.");
  });

  it("does not flash while the state is still loading", () => {
    vi.mocked(usePaused).mockReturnValue(
      snapshot({ state: "unknown", paused: undefined, isLoading: true })
    );
    render(<PausedBanner />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("warns when the state could not be read (unknown)", () => {
    vi.mocked(usePaused).mockReturnValue(
      snapshot({ state: "unknown", paused: undefined, isLoading: false })
    );
    render(<PausedBanner />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Market status could not be confirmed."
    );
  });
});
