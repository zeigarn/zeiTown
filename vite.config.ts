import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative paths: the build runs from any folder (the portfolio serves it under /assets/projects/zeiTown/review/).
export default defineConfig({
  base: "./",
  plugins: [react()],
  // Tools that take pictures want pages that stay as they are while files change.
  server: process.env.QUIET ? { hmr: false, watch: null } : undefined,
  // The present game at index.html, the new one's first finished side at slice.html.
  build: { target: "es2022", rollupOptions: { input: ["index.html", "slice.html"] } },
});
