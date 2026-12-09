import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { Toaster } from "sonner"
import { registerSW } from "virtual:pwa-register"
import { AuthProvider } from "@/hooks/use-auth"
import App from "@/App"
import "@/index.css"

// Pastikan aplikasi yang terpasang selalu memakai versi terbaru:
// cek pembaruan setiap kali aplikasi dibuka kembali; saat ada versi baru, halaman dimuat ulang otomatis.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reg.update().catch(() => {})
    })
  },
})

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <App />
      <Toaster richColors position="top-center" closeButton />
    </AuthProvider>
  </StrictMode>,
)
