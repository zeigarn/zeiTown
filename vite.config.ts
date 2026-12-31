import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative paths: the build runs from any folder (the portfolio serves it under /assets/projects/zeiTown/review/).
export default defineConfig({
  base: "./",
  plugins: [react()],
  // Tools that take pictures want pages that stay as they are while files change.
  server: process.env.QUIET ? { hmr: false, watch: null } : undefined,
  // three.js is most of the script and is needed for the first picture, so there is nothing to split off.
  build: { target: "es2022", chunkSizeWarningLimit: 1100 },
});
