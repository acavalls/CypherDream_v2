import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Pantalla shell equivalente a Profile (App.js:89-97). En el cliente
// actual enruta por rol (Admin/DataOwner/Buyer, Profile.js:13-32); eso
// llega en la Fase 1 (S-01).
export default function Profile() {
    return (_jsxs("main", { className: "mx-auto max-w-3xl p-8", children: [_jsx("h1", { className: "text-2xl font-bold tracking-tight", children: "Perfil" }), _jsx("p", { className: "mt-4 text-muted-foreground", children: "Roles y operativa pendientes de la Fase 1 (S-01)." })] }));
}
