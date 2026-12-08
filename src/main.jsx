import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { Toaster } from "sonner"
import { AuthProvider } from "@/hooks/use-auth"
import App from "@/App"
import "@/index.css"

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <App />
      <Toaster richColors position="top-center" closeButton />
    </AuthProvider>
  </StrictMode>,
)
