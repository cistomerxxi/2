import { lazy, Suspense } from "react"
import { HashRouter, Navigate, Route, Routes } from "react-router"
import { LogOut, ShieldAlert } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { Layout } from "@/components/layout"
import { DaftarSkeleton, Skeleton } from "@/components/common"
import { Button } from "@/components/ui/button"
import LoginPage from "@/pages/login"

const Kasir = lazy(() => import("@/pages/kasir"))
const Penjualan = lazy(() => import("@/pages/penjualan"))
const Produk = lazy(() => import("@/pages/produk"))
const Pelanggan = lazy(() => import("@/pages/pelanggan"))
const Pengguna = lazy(() => import("@/pages/pengguna"))

// kerangka halaman saat aplikasi atau halaman sedang dimuat
function FullLoader() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-11 w-full rounded-xl" />
      <DaftarSkeleton baris={7} />
    </div>
  )
}

function Nonaktif() {
  const { signOut, profile } = useAuth()
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-sm text-center">
        <ShieldAlert className="mx-auto mb-3 size-10 text-amber-600" />
        <h1 className="text-xl font-bold">Akun belum aktif</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {profile
            ? "Akun Anda sedang dinonaktifkan. Hubungi admin untuk mengaktifkannya kembali."
            : "Profil akun tidak ditemukan. Hubungi admin."}
        </p>
        <Button variant="outline" className="mt-5" onClick={signOut}>
          <LogOut /> Keluar
        </Button>
      </div>
    </div>
  )
}

export default function App() {
  const { loading, session, profile, isAdmin } = useAuth()
  if (loading) return <FullLoader />
  if (!session) return <LoginPage />
  if (!profile || !profile.aktif) return <Nonaktif />

  return (
    <HashRouter>
      <Suspense fallback={<FullLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Kasir />} />
            <Route path="penjualan" element={<Penjualan />} />
            <Route path="produk" element={<Produk />} />
            {isAdmin && <Route path="pelanggan" element={<Pelanggan />} />}
            {isAdmin && <Route path="pengguna" element={<Pengguna />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
