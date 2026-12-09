import { useState } from "react"
import { ArrowRight, CircleAlert, Eye, EyeOff, Lock, ShoppingCart, User } from "lucide-react"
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
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-white px-6 py-10 font-[Inter,sans-serif]">
      {/* lengkung hijau lembut di sudut */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -left-32 size-96 rounded-full bg-emerald-100/70" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-48 -left-20 size-[28rem] rounded-full bg-emerald-50/80" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 -bottom-44 size-[26rem] rounded-full bg-emerald-100/60" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-32 size-72 rounded-full bg-emerald-100/70" />

      <div className="relative w-full max-w-sm animate-in duration-500 fade-in slide-in-from-bottom-3">
        <div className="mb-9 flex flex-col items-center text-center">
          <div className="relative grid size-20 place-items-center rounded-[1.6rem] bg-linear-to-br from-[#0f766e] to-[#064e4b] shadow-lg shadow-teal-900/20">
            <span aria-hidden="true" className="absolute top-[2.1rem] left-2.5 flex flex-col gap-1">
              <i className="block h-0.5 w-3.5 rounded-full bg-white/40" />
              <i className="block h-0.5 w-2.5 rounded-full bg-white/40" />
            </span>
            <ShoppingCart className="relative ml-3 size-9 text-white" strokeWidth={2} />
          </div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900">{APP_NAME}</h1>
          <p className="mt-2 text-base text-slate-500">Kelola penjualan dengan mudah</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="relative">
            <User aria-hidden="true" className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-slate-500" />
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
              className="h-14 rounded-full border-slate-200 bg-white pl-14 text-base shadow-sm shadow-slate-200/70 transition-shadow focus-visible:shadow-md"
            />
          </div>
          <div className="relative">
            <Lock aria-hidden="true" className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-slate-500" />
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
              className="h-14 rounded-full border-slate-200 bg-white pr-14 pl-14 text-base shadow-sm shadow-slate-200/70 transition-shadow focus-visible:shadow-md"
            />
            <button
              type="button"
              aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              onClick={() => setLihat((v) => !v)}
              className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-slate-100"
            >
              {lihat ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>

          {galat && (
            <p role="alert" className="flex items-center gap-2 px-2 text-sm text-destructive animate-in fade-in">
              <CircleAlert className="size-4 shrink-0" /> {galat}
            </p>
          )}

          <Button
            type="submit"
            disabled={busy}
            className="h-14 w-full rounded-full bg-[#02594f] text-base font-semibold text-white shadow-lg shadow-teal-900/25 transition-all hover:bg-[#02594f]/90 active:scale-[0.98]"
          >
            {busy ? <Spinner /> : <>Masuk <ArrowRight className="size-5" /></>}
          </Button>
        </form>

        <PasangAplikasi className="mt-6" />
      </div>
    </main>
  )
}
