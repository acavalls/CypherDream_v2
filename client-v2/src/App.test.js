import { jsx as _jsx } from "react/jsx-runtime";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect } from "vitest";
import App from "./App";
// Test de humo del shell (T017, FR-008/SC-004): las cuatro rutas
// equivalentes (App.js:69-124) renderizan sin errores y sin negocio.
function montar(ruta) {
    return render(_jsx(MemoryRouter, { initialEntries: [ruta], children: _jsx(App, {}) }));
}
describe("shell client-v2: rutas equivalentes al cliente actual", () => {
    it("renderiza Home en /", () => {
        montar("/");
        expect(screen.getByText("CypherDream")).toBeTruthy();
    });
    it("renderiza Tutorial en /tutorial", () => {
        montar("/tutorial");
        expect(screen.getByText("Tutorial")).toBeTruthy();
    });
    it("renderiza Marketplace en /marketplace", () => {
        montar("/marketplace");
        expect(screen.getByText("Marketplace")).toBeTruthy();
    });
    it("renderiza Perfil en /profile", () => {
        montar("/profile");
        expect(screen.getByText("Perfil")).toBeTruthy();
    });
});
