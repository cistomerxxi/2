import { useState } from "react"
import { CircleAlert, Eye, EyeOff, ShoppingCart } from "lucide-react"
import { APP_NAME, supabase } from "@/lib/supabase"
import { errMsg } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/common"
import { PasangAplikasi } from "@/components/pasang-aplikasi"

// Username dipetakan ke email internal; harus sama dengan DOMAIN di fungsi kelola-pengguna.
const DOMAIN = "elte2.local"

function pesanMasuk(error) {
  const m = String(error?.message ?? "").toLowerCase()
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "Username atau kata sandi salah."
  if (m.includes("failed to fetch") || m.includes("network")) return "Tidak bisa terhubung ke internet."
  if (m.includes("rate limit") || m.includes("too many")) return "Terlalu banyak percobaan, coba lagi sebentar."
  return errMsg(error)
}

export default function LoginPage() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [lihat, setLihat] = useState(false)
  const [galat, setGalat] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setGalat("")
    const id = username.trim()
    // tanpa @ dianggap username; akun lama boleh tetap memakai email
    const emailMasuk = id.includes("@") ? id : `${id.toLowerCase()}@${DOMAIN}`
    const { error } = await supabase.auth.signInWithPassword({ email: emailMasuk, password })
    setBusy(false)
    if (error) setGalat(pesanMasuk(error))
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 py-10">
      <div className="w-full max-w-xs">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <ShoppingCart className="size-6" strokeWidth={2.25} />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight">{APP_NAME}</h1>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <Input
            aria-label="Username"
            placeholder="Username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            required
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              if (galat) setGalat("")
            }}
            className="h-12 rounded-xl bg-card text-base"
          />
          <div className="relative">
            <Input
              aria-label="Kata sandi"
              placeholder="Kata sandi"
              type={lihat ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (galat) setGalat("")
              }}
              className="h-12 rounded-xl bg-card pr-12 text-base"
            />
            <button
              type="button"
              aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              onClick={() => setLihat((v) => !v)}
              className="absolute top-1/2 right-1.5 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground"
            >
              {lihat ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </button>
          </div>

          {galat && (
            <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <CircleAlert className="size-4 shrink-0" /> {galat}
            </p>
          )}

          <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-base" disabled={busy}>
            {busy ? <Spinner /> : "Masuk"}
          </Button>
        </form>

        <PasangAplikasi className="mt-6" />
      </div>
    </main>
  )
}
