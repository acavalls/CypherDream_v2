import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect } from "vitest";
import App from "./App";

// Shell smoke test (T017, FR-008/SC-004): the four equivalent routes
// (App.js:69-124) render without errors and without business logic.
function montar(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>
  );
}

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
});
