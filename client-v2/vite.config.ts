/// <reference types="vitest" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(fileURLToPath(import.meta.url));

// Kubo rejects browser requests that carry an Origin header (403). The
// browser talks same-origin to Vite, so the /kubo proxy must drop Origin and
// Referer before forwarding (research.md §2: same-origin proxy, no CORS
// enabled on Kubo). This runs before Vite's proxy middleware.
function stripOriginForKubo(): Plugin {
  return {
    name: "strip-origin-for-kubo",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && req.url.startsWith("/kubo")) {
          delete req.headers.origin;
          delete req.headers.referer;
          // Kubo also rejects browser-like User-Agents (Mozilla/...) with
          // 403 as a CSRF guard; present a server-side UA instead.
          req.headers["user-agent"] = "cypherdream-vite-proxy";
        }
        next();
      });
    },
  };
}

export default defineConfig({
  // Configuración local única en la raíz del repo (.env): el cliente comparte
  // el mismo punto de verdad que el resto del stack.
  envDir: path.resolve(raiz, ".."),
  plugins: [react(), stripOriginForKubo()],
  server: {
    headers: {
      "Cache-Control": "no-store",
    },
    proxy: {
      "/catalog-api": "http://127.0.0.1:3002",
      "/kubo": {
        target: "http://127.0.0.1:5001",
        rewrite: (path) => path.replace(/^\/kubo/, ""),
      },
      "/cluster": {
        target: "http://127.0.0.1:9094",
        rewrite: (path) => path.replace(/^\/cluster/, ""),
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(raiz, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
  },
});
