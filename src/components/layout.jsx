import { useState } from "react"
import { NavLink, Outlet, useLocation } from "react-router"
import { LogOut, Menu, Package, ReceiptText, ShieldCheck, ShoppingCart, Users } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { APP_NAME } from "@/lib/supabase"
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const NAV = [
  { to: "/", label: "Catat Penjualan", icon: ShoppingCart, end: true },
  { to: "/penjualan", label: "Penjualan", icon: ReceiptText },
  { to: "/produk", label: "Produk", icon: Package },
  { to: "/pelanggan", label: "Pelanggan", icon: Users, admin: true },
  { to: "/pengguna", label: "Pengguna", icon: ShieldCheck, admin: true },
]

// halaman yang animasinya dimatikan agar ringan
const TANPA_ANIMASI = ["/penjualan"]

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-9 place-items-center rounded-lg bg-sidebar-primary text-sidebar">
        <ShoppingCart className="size-5" strokeWidth={2.5} />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-extrabold text-white">{APP_NAME}</p>
        <p className="text-[11px] text-sidebar-foreground/70">Kasir & manajemen toko</p>
      </div>
    </div>
  )
}

function SidebarBody({ onNavigate }) {
  const { profile, isAdmin, signOut } = useAuth()
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-5 py-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {NAV.filter((n) => !n.admin || isAdmin).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-sidebar-accent text-white shadow-inner [&>svg]:text-sidebar-primary"
                  : "hover:bg-sidebar-accent/60 hover:text-white",
              )
            }
          >
            <Icon className="size-[18px]" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-lg bg-sidebar-accent/60 p-3">
        <p className="truncate text-sm font-bold text-white">{profile?.nama || "Pengguna"}</p>
        <p className="text-xs capitalize text-sidebar-foreground/70">{profile?.role}</p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 w-full justify-start px-2 text-sidebar-foreground hover:bg-sidebar hover:text-white"
          onClick={signOut}
        >
          <LogOut /> Keluar
        </Button>
      </div>
    </div>
  )
}

export function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const tanpaAnimasi = TANPA_ANIMASI.some((p) => pathname.startsWith(p))
  return (
    <div className="min-h-dvh overflow-x-clip lg:pl-64">
      {/* mematikan semua animasi dan transisi, termasuk dialog yang tampil di luar halaman */}
      {tanpaAnimasi && (
        <style>{`*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}`}</style>
      )}
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarBody />
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-sidebar px-4 py-3 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-sidebar-accent hover:text-white"
          onClick={() => setOpen(true)}
          aria-label="Buka menu"
        >
          <Menu />
        </Button>
        <Logo />
      </header>
      <Dialog open={open} onOpenChange={setOpen}>
        <SheetContent aria-describedby={undefined}>
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <SidebarBody onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Dialog>

      <main className="mx-auto w-full max-w-7xl min-w-0 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  )
}
