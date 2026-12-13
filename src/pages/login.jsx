import { useState } from "react"
import { CircleAlert, Eye, EyeOff, LogIn, MessageCircle, Search, ShoppingCart, User, Lock } from "lucide-react"
import { APP_NAME, supabase } from "@/lib/supabase"
import { errMsg } from "@/lib/utils"
import { VERSI } from "@/lib/versi"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Spinner } from "@/components/common"
import { PasangAplikasi } from "@/components/pasang-aplikasi"

// Username dipetakan ke email internal; harus sama dengan DOMAIN di fungsi kelola-pengguna.
const DOMAIN = "elte2.local"

const FITUR = [
  { icon: ShoppingCart, judul: "Catat penjualan cepat", teks: "Cari produk, atur jumlah, simpan dalam hitungan detik." },
  { icon: Search, judul: "Ribuan produk siap dicari", teks: "Ketik nama, brand, atau kode — hasil langsung muncul." },
  { icon: MessageCircle, judul: "Nota ke WhatsApp", teks: "Satu ketukan jadi gambar nota yang rapi." },
]

function pesanMasuk(error) {
  const m = String(error?.message ?? "").toLowerCase()
  if (m.includes("invalid login") || m.includes("invalid credentials")) {
    return "Username atau kata sandi salah. Periksa lagi, perhatikan huruf besar dan kecil pada kata sandi."
  }
  if (m.includes("failed to fetch") || m.includes("network")) {
    return "Tidak bisa terhubung. Periksa koneksi internet Anda lalu coba lagi."
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
  }
  return errMsg(error)
}

function Merek({ terang }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`grid size-11 place-items-center rounded-2xl ${terang ? "bg-white/15 text-white" : "bg-primary text-primary-foreground"}`}
      >
        <ShoppingCart className="size-5" strokeWidth={2.25} />
      </div>
      <div className="leading-tight">
        <p className={`text-base font-bold ${terang ? "text-white" : ""}`}>{APP_NAME}</p>
        <p className={`text-xs ${terang ? "text-white/70" : "text-muted-foreground"}`}>Kasir &amp; manajemen toko</p>
      </div>
    </div>
  )
}

export default function LoginPage() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [lihat, setLihat] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [galat, setGalat] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setGalat("")
    const id = username.trim()
    // tanpa @ → dianggap username; akun lama boleh tetap memakai email
    const emailMasuk = id.includes("@") ? id : `${id.toLowerCase()}@${DOMAIN}`
    const { error } = await supabase.auth.signInWithPassword({ email: emailMasuk, password })
    setBusy(false)
    if (error) setGalat(pesanMasuk(error))
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Panel samping (layar lebar) */}
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <Merek terang />
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-bold tracking-tight text-white">
            Catat penjualan, lebih cepat dan rapi.
          </h2>
          <ul className="mt-8 space-y-5">
            {FITUR.map(({ icon: Icon, judul, teks }) => (
              <li key={judul} className="flex gap-3.5">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-white">
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">{judul}</p>
                  <p className="text-sm text-white/70">{teks}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© {new Date().getFullYear()} {APP_NAME}</p>
        <div className="pointer-events-none absolute -right-28 -bottom-28 size-[26rem] rounded-full border-[44px] border-white/5" />
      </aside>

      {/* Formulir */}
      <main className="flex min-h-dvh flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="m-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Merek />
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight">Masuk ke akun Anda</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Gunakan username dan kata sandi yang diberikan admin.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate={false}>
            <Field label="Username" htmlFor="username">
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="username"
                  type="text"
                  inputMode="text"
                  enterKeyHint="next"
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
                  placeholder="contoh: budi"
                  className="h-12 pl-11 text-base"
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">Cukup username, tidak perlu memakai @.</p>
            </Field>

            <Field label="Kata sandi" htmlFor="password">
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={lihat ? "text" : "password"}
                  enterKeyHint="go"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (galat) setGalat("")
                  }}
                  onKeyUp={(e) => setCapsLock(!!e.getModifierState?.("CapsLock"))}
                  onBlur={() => setCapsLock(false)}
                  className="h-12 pr-12 pl-11 text-base"
                />
                <button
                  type="button"
                  aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  aria-pressed={lihat}
                  onClick={() => setLihat((v) => !v)}
                  className="absolute top-1/2 right-1.5 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  {lihat ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                </button>
              </div>
              {capsLock && <p className="mt-1.5 text-xs font-medium text-amber-600">Caps Lock sedang aktif.</p>}
            </Field>

            {galat && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" />
                <p>{galat}</p>
              </div>
            )}

            <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-base" disabled={busy}>
              {busy ? <Spinner /> : <LogIn />} {busy ? "Memeriksa…" : "Masuk"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
            Lupa kata sandi atau belum punya akun?
            <br />
            Hubungi admin — admin bisa menambah akun dan mengganti sandi di menu Pengguna.
          </p>

          <PasangAplikasi className="mt-6" />

          <p className="mt-6 text-center text-[11px] text-muted-foreground/70">Versi {VERSI}</p>
        </div>
      </main>
    </div>
  )
}
