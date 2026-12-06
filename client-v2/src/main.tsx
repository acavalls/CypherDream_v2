import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import { registerDownloadServiceWorker } from "@/lib/service-worker";

// Routes equivalent to the current client (App.js:69-124): Home (/),
// Tutorial (/tutorial), Marketplace (/marketplace) and Profile (/profile).
// The QueryClientProvider and the wallet session live inside App
// (Phase 1, S-01).
void registerDownloadServiceWorker();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
