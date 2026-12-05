/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  server: {
    headers: {
      "Cache-Control": "no-store",
    },
    proxy: {
      "/catalog-api": "http://127.0.0.1:3002",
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
