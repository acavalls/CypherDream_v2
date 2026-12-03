import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";

// Rutas equivalentes al cliente actual (App.js:69-124): Home (/),
// Tutorial (/tutorial), Marketplace (/marketplace) y Profile (/profile).
// El QueryClientProvider y la sesión de cartera viven dentro de App
// (Fase 1, S-01).
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
