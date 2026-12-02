import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Tutorial from "./pages/Tutorial";
import Marketplace from "./pages/Marketplace";
import Profile from "./pages/Profile";
// Shell de la Fase 0: cuatro rutas equivalentes al cliente actual
// (FR-007). Sin lógica de negocio.
export default function App() {
    return (_jsx("div", { className: "min-h-screen bg-background text-foreground", children: _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(Home, {}) }), _jsx(Route, { path: "/tutorial", element: _jsx(Tutorial, {}) }), _jsx(Route, { path: "/marketplace", element: _jsx(Marketplace, {}) }), _jsx(Route, { path: "/profile", element: _jsx(Profile, {}) })] }) }));
}
