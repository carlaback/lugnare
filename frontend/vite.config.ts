/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const content = fileURLToPath(new URL("../content", import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@content": content,
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: [".", content] },
    // Samma ursprung som i produktion: /api går via Vite till FastAPI.
    proxy: { "/api": { target: `http://127.0.0.1:${process.env.API_PORT ?? "8010"}`, changeOrigin: false } },
  },
  build: {
    // Inga inline-skript i den byggda sidan, så att CSP kan vara script-src 'self'.
    modulePreload: { polyfill: false },
    sourcemap: false,
    assetsInlineLimit: 0,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    css: false,
  },
});
