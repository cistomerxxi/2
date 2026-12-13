import { useEffect, useState } from "react"
import { NavLink, Outlet, useLocation } from "react-router"
import {
  ChevronRight,
  Ellipsis,
  LogOut,
  Package,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Users,
} from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { APP_NAME } from "@/lib/supabase"
import { VERSI, segarkanAplikasi } from "@/lib/versi"
import { BottomSheetContent, Dialog, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { PasangAplikasi } from "@/components/pasang-aplikasi"
import { cn } from "@/lib/utils"

const NAV = [
  { to: "/", label: "Catat Penjualan", short: "Catat", icon: ShoppingCart, end: true },
  { to: "/penjualan", label: "Penjualan", short: "Penjualan", icon: ReceiptText },
  { to: "/produk", label: "Produk", short: "Produk", icon: Package },
  { to: "/pelanggan", label: "Pelanggan", short: "Pelanggan", icon: Users, admin: true },
  { to: "/pengguna", label: "Pengguna", short: "Pengguna", icon: ShieldCheck, admin: true },
]

const TABS = NAV.filter((n) => !n.admin)
const EXTRA = NAV.filter((n) => n.admin)

/** Keterangan di bawah nama aplikasi pada bilah atas HP, sesuai halaman */
const SUBJUDUL = {
  "/": "Pencatatan penjualan",
  "/penjualan": "Riwayat penjualan",
  "/produk": "Daftar produk",
  "/pelanggan": "Data pelanggan",
  "/pengguna": "Kelola pengguna",
}

/** Input yang memunculkan keyboard (bukan checkbox, tombol, tanggal, dll.) */
const TANPA_KEYBOARD = ["checkbox", "radio", "button", "submit", "reset", "range", "file", "color", "date", "time", "month"]
function memunculkanKeyboard(el) {
  if (!(el instanceof HTMLElement)) return false
  if (el.matches("textarea")) return true
  return el.matches("input") && !TANPA_KEYBOARD.includes(el.type)
}

function Logo({ sub = "Kasir & manajemen toko" }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
        <ShoppingCart className="size-5" strokeWidth={2.25} />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-bold">{APP_NAME}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
    </div>
  )
}

/** Menu samping untuk komputer (layar lebar + mouse) */
function SideNav() {
  const { profile, isAdmin, signOut } = useAuth()
  return (
    <div className="flex h-full flex-col border-r bg-card">
      <div className="px-5 py-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {NAV.filter((n) => !n.admin || isAdmin).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            viewTransition
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )
            }
          >
            <Icon className="size-[18px]" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-xl bg-muted p-3">
        <p className="truncate text-sm font-bold">{profile?.nama || "Pengguna"}</p>
        <p className="text-xs capitalize text-muted-foreground">{profile?.role}</p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 w-full justify-start px-2 text-muted-foreground"
          onClick={signOut}
        >
          <LogOut /> Keluar
        </Button>
        <p className="mt-2 px-2 text-[11px] text-muted-foreground/70">Versi {VERSI}</p>
      </div>
    </div>
  )
}

/** Latar tab aktif: elemen bersama yang meluncur antar tab saat pindah halaman */
function LatarAktif() {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 rounded-2xl bg-accent"
      style={{ viewTransitionName: "tab-aktif" }}
    />
  )
}

/** Kartu menu tab membulat yang mengambang di bawah layar (HP) */
function TabBar({ onMore, moreActive }) {
  const base =
    "relative flex min-h-[3.25rem] flex-col items-center justify-center rounded-2xl text-[11px] font-semibold transition-colors"
  const isi = "relative flex flex-col items-center gap-0.5"
  return (
    <nav
      aria-label="Menu utama"
      className="tabbar pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] desk:hidden"
    >
      <div className="pointer-events-auto mx-auto grid max-w-sm grid-cols-4 gap-1 rounded-3xl border bg-card/95 p-1.5 shadow-lg backdrop-blur">
        {TABS.map(({ to, short, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            viewTransition
            className={({ isActive }) => cn(base, isActive ? "text-accent-foreground" : "text-muted-foreground")}
          >
            {({ isActive }) => (
              <>
                {isActive && <LatarAktif />}
                <span className={isi}>
                  <Icon className="size-5" strokeWidth={isActive ? 2.4 : 1.8} />
                  {short}
                </span>
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onMore}
          className={cn(base, "cursor-pointer", moreActive ? "text-accent-foreground" : "text-muted-foreground")}
        >
          {moreActive && <LatarAktif />}
          <span className={isi}>
            <Ellipsis className="size-5" strokeWidth={moreActive ? 2.4 : 1.8} />
            Lainnya
          </span>
        </button>
      </div>
    </nav>
  )
}

/** Panel dari bawah: profil, menu admin, perbarui aplikasi, keluar */
function MoreSheet({ open, onOpenChange }) {
  const { profile, isAdmin, signOut } = useAuth()
  const initial = (profile?.nama || "P").trim().charAt(0).toUpperCase()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent aria-describedby={undefined}>
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border" />
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-base font-bold text-accent-foreground">
            {initial}
          </div>
          <div className="min-w-0">
            <DialogTitle className="truncate text-base">{profile?.nama || "Pengguna"}</DialogTitle>
            <p className="mt-1 text-xs capitalize text-muted-foreground">{profile?.role}</p>
          </div>
        </div>
        <div className="space-y-1 overflow-y-auto px-3 pb-3">
          {isAdmin &&
            EXTRA.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                viewTransition
                onClick={() => onOpenChange(false)}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
                    isActive ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                  )
                }
              >
                <Icon className="size-[18px] text-muted-foreground" />
                <span className="flex-1">{label}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </NavLink>
            ))}
          <button
            type="button"
            onClick={segarkanAplikasi}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors hover:bg-muted"
          >
            <RefreshCw className="size-[18px] text-muted-foreground" />
            <span className="flex-1 text-left">Perbarui aplikasi</span>
            <span className="text-xs font-normal text-muted-foreground">Versi {VERSI}</span>
          </button>
          <button
            type="button"
            onClick={signOut}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-destructive transition-colors hover:bg-muted"
          >
            <LogOut className="size-[18px]" />
            Keluar
          </button>
        </div>
      </BottomSheetContent>
    </Dialog>
  )
}

export function Layout() {
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()
  const moreActive = pathname === "/pelanggan" || pathname === "/pengguna"

  // Saat mengetik (keyboard terbuka), sembunyikan menu bawah supaya tidak ikut naik di atas keyboard
  useEffect(() => {
    const root = document.documentElement
    let timer
    const masuk = (e) => {
      if (!memunculkanKeyboard(e.target)) return
      clearTimeout(timer)
      root.dataset.keyboard = "1"
    }
    const keluar = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        delete root.dataset.keyboard
      }, 150)
    }
    document.addEventListener("focusin", masuk)
    document.addEventListener("focusout", keluar)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("focusin", masuk)
      document.removeEventListener("focusout", keluar)
      delete root.dataset.keyboard
    }
  }, [])

  return (
    <div className="min-h-dvh overflow-x-clip desk:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 desk:block">
        <SideNav />
      </aside>

      <header className="sticky top-0 z-30 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur desk:hidden">
        <div className="mx-auto flex h-16 max-w-xl items-center px-4">
          <Logo sub={SUBJUDUL[pathname] ?? "Kasir & manajemen toko"} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl min-w-0 px-4 py-4 pb-36 sm:px-6 lg:px-8 lg:py-8 desk:pb-8">
        <PasangAplikasi className="mx-auto mb-3 max-w-xl" />
        {/* isi halaman diberi nama agar bisa dianimasikan saat pindah halaman */}
        <div style={{ viewTransitionName: "halaman" }}>
          <Outlet />
        </div>
      </main>

      <TabBar onMore={() => setMore(true)} moreActive={moreActive} />
      <MoreSheet open={more} onOpenChange={setMore} />
    </div>
  )
}
