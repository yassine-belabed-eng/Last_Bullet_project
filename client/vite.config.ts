/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// En développement, Vite (port 5173) relaie /api vers le serveur Express
// (port 12000) : les appels sont same-origin et le cookie de session
// HttpOnly fonctionne sans configuration CORS côté navigateur.
const API_TARGET = process.env.API_TARGET || "http://localhost:12000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: API_TARGET, changeOrigin: false },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
  build: {
    outDir: "dist",
    // Pas de script inline injecté (compatible avec une CSP stricte)
    modulePreload: { polyfill: false },
    // three.js (~550 kB, 138 kB gzip) est isolé dans le fichier de la
    // mascotte, chargé à la demande après la page : seuil relevé pour lui
    // seulement (le bundle principal reste vers 420 kB).
    chunkSizeWarningLimit: 600,
  },
});
