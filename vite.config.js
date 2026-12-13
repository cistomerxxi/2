import { fileURLToPath, URL } from "node:url"
import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  // GitHub Pages menyajikan repo "2" di https://<user>.github.io/2/
  const base = command === "build" ? env.VITE_BASE || "/2/" : "/"
  const appName = env.VITE_APP_NAME || "Sales Sharing gan"
  // 7 huruf pertama kode commit (diisi otomatis oleh GitHub Actions) untuk label versi di aplikasi
  const versi = (process.env.GITHUB_SHA || "dev").slice(0, 7)

  return {
    base,
    define: { __APP_VERSI__: JSON.stringify(versi) },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["icon.svg", "icon-maskable.svg"],
        manifest: {
          name: appName,
          short_name: "Sales Sharing",
          description: "Kasir, penjualan, produk dan pelanggan",
          lang: "id",
          theme_color: "#ffffff",
          background_color: "#fafbfb",
          display: "standalone",
          start_url: ".",
          scope: ".",
          icons: [
            { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
            { src: "icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,woff2}"],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallback: "index.html",
        },
      }),
    ],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    build: {
      chunkSizeWarningLimit: 1500,
    },
  }
})
