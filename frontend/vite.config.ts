import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: {
    port: 5173,
    // In local dev, /api is proxied to the FastAPI server so no CORS setup is needed.
    proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } },
  },
});
