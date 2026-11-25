import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["studyai-icon.svg"],
      manifest: {
        name: "StudyAI",
        short_name: "StudyAI",
        description: "自分のペースで学び、理解を深める",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        background_color: "#07110e",
        theme_color: "#07110e",
        icons: [
          { src: "/studyai-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/studyai-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }
        ]
      }
    })
  ],
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" },
  build: {
    target: "es2022",
    sourcemap: true,
    rollupOptions: {
      output: { manualChunks: { react: ["react", "react-dom"] } }
    }
  }
});