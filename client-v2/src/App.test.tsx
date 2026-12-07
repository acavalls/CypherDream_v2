import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({
  state: "active" as "active" | "paused" | "unknown",
}));

vi.mock("@/hooks/usePaused", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/usePaused")>();
  return {
    ...actual,
    PauseProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
    usePaused: () => ({
      state: h.state,
      paused: h.state === "paused",
      isLoading: false,
      error: null,
      refetch: () => {},
    }),
  };
});

import App from "./App";

// Shell smoke test (T017, FR-008/SC-004): the four equivalent routes
// (App.js:69-124) render without errors and without business logic.
// S-09 adds a global pause banner, visible on every route (also without a
// wallet, read through the public provider).
function montar(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>
  );
}

beforeEach(() => {
  h.state = "active";
});

describe("client-v2 shell: routes equivalent to the current client", () => {
  it("renders Home at /", () => {
    montar("/");
    expect(screen.getByText("CypherDream")).toBeTruthy();
  });

  it("renders Tutorial at /tutorial", () => {
    montar("/tutorial");
    expect(screen.getByText("Tutorial")).toBeTruthy();
  });

  it("renders Marketplace at /marketplace", () => {
    montar("/marketplace");
    expect(screen.getByText("Marketplace")).toBeTruthy();
  });

  it("renders Profile at /profile", () => {
    montar("/profile");
    expect(screen.getByText("Profile")).toBeTruthy();
  });

  it("shows the global pause notice on any route, even without a wallet", () => {
    h.state = "paused";
    montar("/");
    expect(screen.getByText(/Market paused\./)).toBeTruthy();
  });
});
