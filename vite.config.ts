import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // The API (api/, `npm run dev` → port 3000) serves these unprefixed
      // route groups. Proxy them so same-origin dev fetches work with an
      // empty VITE_API_URL; set VITE_API_URL only to point at a remote API.
      // Keep this list in sync with the API's route table (api/README.md).
      "/seerr": { target: "http://localhost:3000", changeOrigin: true },
      "/sonarr": { target: "http://localhost:3000", changeOrigin: true },
      "/letterboxd": { target: "http://localhost:3000", changeOrigin: true },
      "/tmdb": { target: "http://localhost:3000", changeOrigin: true },
    },
  },
});