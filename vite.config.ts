import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  base: "./",
  publicDir: "prototype/park-3d/assets",
  build: {
    rollupOptions: {
      input: ["index.html", "prototype/park-3d.html", "atlas.html"],
      output: {
        manualChunks: {
          three: ["three"],
          react: ["react", "react-dom/client"],
        },
      },
    },
  },
});
