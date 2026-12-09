import { useState } from "react"
import { toast } from "sonner"
import { LogIn, ShoppingCart } from "lucide-react"
import { APP_NAME, supabase } from "@/lib/supabase"
import { errMsg } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Spinner } from "@/components/common"
import { PasangAplikasi } from "@/components/pasang-aplikasi"

// Username dipetakan ke email internal; harus sama dengan DOMAIN di fungsi kelola-pengguna.
const DOMAIN = "elte2.local"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const id = email.trim()
    const emailMasuk = id.includes("@") ? id : `${id.toLowerCase()}@${DOMAIN}`
    const { error } = await supabase.auth.signInWithPassword({ email: emailMasuk, password })
    setBusy(false)
    if (error) toast.error(errMsg(error))
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-sidebar-primary text-sidebar">
            <ShoppingCart className="size-6" strokeWidth={2.5} />
          </div>
          <span className="text-lg font-extrabold text-white">{APP_NAME}</span>
        </div>
        <div>
          <p className="max-w-md text-4xl leading-tight font-extrabold text-white">
            Catat penjualan, cari produk, dan pantau omzet — dalam satu tempat.
          </p>
          <p className="mt-4 max-w-md text-sidebar-foreground/80">
            Ribuan produk siap dicari dalam hitungan detik. Nota PDF dan laporan Excel tinggal satu
            klik.
          </p>
        </div>
        <div className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full border-[40px] border-sidebar-primary/15" />
        <p className="text-xs text-sidebar-foreground/60">© {new Date().getFullYear()}</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <form onSubmit={submit} className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Masuk</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Gunakan akun yang sudah didaftarkan oleh admin.
              </p>
            </div>
            <Field label="Username atau email" htmlFor="email">
              <Input
                id="email"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="username"
              />
            </Field>
            <Field label="Kata sandi" htmlFor="password">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? <Spinner /> : <LogIn />} Masuk
            </Button>
          </form>
          <PasangAplikasi className="mt-6" />
        </div>
      </div>
    </div>
  )
}
