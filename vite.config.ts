import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative paths: the build runs from any folder (the portfolio serves it under /assets/projects/zeiTown/review/).
export default defineConfig({
  base: "./",
  plugins: [react()],
});
