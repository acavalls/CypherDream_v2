import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/read-provider", () => ({
  createReadOnlyContract: vi.fn(),
}));

import { createReadOnlyContract } from "@/lib/read-provider";
import { assertMarketActive, PauseProvider, usePaused } from "./usePaused";

function Probe() {
  const { state } = usePaused();
  return <span data-testid="state">{state}</span>;
}

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PauseProvider>
        <Probe />
      </PauseProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("usePaused (S-09, FR-008)", () => {
  it("reads an active market from paused()", async () => {
    vi.mocked(createReadOnlyContract).mockReturnValue({
      paused: vi.fn().mockResolvedValue(false),
    } as never);
    mount();
    await waitFor(() =>
      expect(screen.getByTestId("state").textContent).toBe("active")
    );
  });

  it("reads a paused market from paused()", async () => {
    vi.mocked(createReadOnlyContract).mockReturnValue({
      paused: vi.fn().mockResolvedValue(true),
    } as never);
    mount();
    await waitFor(() =>
      expect(screen.getByTestId("state").textContent).toBe("paused")
    );
  });

  it("reports unknown when the state cannot be read (fail-safe)", async () => {
    vi.mocked(createReadOnlyContract).mockImplementation(() => {
      throw new Error("contract not configured");
    });
    mount();
    await waitFor(() =>
      expect(screen.getByTestId("state").textContent).toBe("unknown")
    );
  });

  it("defaults to active outside a PauseProvider", () => {
    render(<Probe />);
    expect(screen.getByTestId("state").textContent).toBe("active");
  });

  it("only allows mutations when the state is explicitly active", () => {
    expect(() => assertMarketActive("active")).not.toThrow();
    expect(() => assertMarketActive("paused")).toThrow("Market is paused.");
    expect(() => assertMarketActive("unknown")).toThrow("Market is paused.");
  });
});
