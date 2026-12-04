import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, API calls to /api are forwarded to the Node server on port 8080.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8080" } }
});
