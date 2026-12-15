import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        // The API serves unprefixed routes (/seerr/*); strip the dev prefix.
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
