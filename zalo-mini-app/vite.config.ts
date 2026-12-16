import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src")
    }
  },
  server: {
    port: 3001,
    host: true,
    proxy: {
      "/public": {
        target: "http://127.0.0.1:4000",
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: "www",
    assetsDir: "assets",
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks: {
          leaflet: ["leaflet"],
          zaui: ["zmp-ui", "zmp-sdk"]
        }
      }
    }
  }
});
