import { defineConfig } from "vite"

export default defineConfig({
  base: "./",
  server: { cors: { origin: /^https:\/\/([\w-]+\.)*owlbear\.rodeo$/ } },
  build: { rollupOptions: { input: ["index.html", "background.html"] } },
})
