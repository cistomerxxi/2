import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Eye, EyeOff, KeyRound, ShieldCheck, UserPlus } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { errMsg } from "@/lib/utils"
import { EmptyState, GagalMuat, PageHeader, Spinner } from "@/components/common"
import { useJagaTutup } from "@/components/jaga-tutup"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/** Memanggil fungsi server `kelola-pengguna` (hanya admin yang diizinkan). */
async function panggil(body) {
  const { data, error } = await supabase.functions.invoke("kelola-pengguna", { body })
  if (error) {
    let pesan = error.message
    try {
      const j = await error.context.json()
      if (j?.error) pesan = j.error
    } catch {
      // pakai pesan bawaan
    }
    throw new Error(pesan)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

const AWAL = { nama: "", username: "", password: "", role: "staf" }

function KolomSandi({ id, value, onChange, placeholder }) {
  const [lihat, setLihat] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={lihat ? "text" : "password"}
        autoComplete="new-password"
        required
        minLength={6}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="h-11 pr-11 text-base"
      />
      <button
        type="button"
        aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        onClick={() => setLihat((v) => !v)}
        className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
      >
        {lihat ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

function TambahDialog({ open, onOpenChange, onDone }) {
  const [f, setF] = useState(AWAL)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) setF(AWAL)
  }, [open])

  // ada isian yang belum disimpan? tanya dulu sebelum menutup
  const kotor = open && Boolean(f.nama || f.username || f.password)
  const { minta, dialog } = useJagaTutup(kotor, () => onOpenChange(false))

  async function simpan(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await panggil({ aksi: "buat", ...f })
      toast.success(`Pengguna ditambahkan. Login dengan username: ${r.username}`)
      onOpenChange(false)
      onDone()
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(true) : !busy && minta())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah pengguna</DialogTitle>
            <DialogDescription>Pengguna masuk memakai username dan kata sandi ini.</DialogDescription>
          </DialogHeader>
          <form onSubmit={simpan} className="space-y-4">
            <Field label="Nama" htmlFor="u-nama">
              <Input
                id="u-nama"
                required
                maxLength={60}
                value={f.nama}
                onChange={(e) => setF((s) => ({ ...s, nama: e.target.value }))}
                placeholder="Nama lengkap"
                className="h-11 text-base"
              />
            </Field>
            <Field label="Username" htmlFor="u-username">
              <Input
                id="u-username"
                required
                minLength={3}
                maxLength={30}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={f.username}
                onChange={(e) => setF((s) => ({ ...s, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") }))}
                placeholder="contoh: budi"
                className="h-11 text-base"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">Huruf kecil, angka, titik, strip, atau garis bawah.</p>
            </Field>
            <Field label="Kata sandi (minimal 6 karakter)" htmlFor="u-sandi">
              <KolomSandi id="u-sandi" value={f.password} onChange={(e) => setF((s) => ({ ...s, password: e.target.value }))} />
            </Field>
            <Field label="Peran" htmlFor="u-role">
              <NativeSelect id="u-role" value={f.role} onChange={(e) => setF((s) => ({ ...s, role: e.target.value }))} className="h-11">
                <option value="staf">Staf (mencatat penjualan)</option>
                <option value="admin">Admin (akses penuh)</option>
              </NativeSelect>
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={minta} disabled={busy}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Spinner /> : <UserPlus />} Tambah
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  )
}

function SandiDialog({ pengguna, onOpenChange }) {
  const [sandi, setSandi] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setSandi("")
  }, [pengguna])

  const kotor = !!pengguna && sandi !== ""
  const { minta, dialog } = useJagaTutup(kotor, () => onOpenChange(false))

  async function simpan(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await panggil({ aksi: "sandi", id: pengguna.id, password: sandi })
      toast.success("Kata sandi diganti")
      onOpenChange(false)
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={!!pengguna} onOpenChange={(v) => (v ? onOpenChange(true) : !busy && minta())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ganti kata sandi</DialogTitle>
            <DialogDescription>{pengguna?.nama || "Pengguna"}</DialogDescription>
          </DialogHeader>
          <form onSubmit={simpan} className="space-y-4">
            <Field label="Kata sandi baru (minimal 6 karakter)" htmlFor="s-sandi">
              <KolomSandi id="s-sandi" value={sandi} onChange={(e) => setSandi(e.target.value)} />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={minta} disabled={busy}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Spinner /> : <KeyRound />} Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  )
}

export default function PenggunaPage() {
  const { user, reloadProfile } = useAuth()
  const [rows, setRows] = useState(null)
  const [galat, setGalat] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [tambah, setTambah] = useState(false)
  const [sandiUntuk, setSandiUntuk] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("profiles").select("*").order("created_at")
    // gagal memuat bukan berarti kosong: tampilkan sebagai kesalahan dengan tombol Muat ulang
    if (error) return setGalat(errMsg(error))
    setGalat(null)
    setRows(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function update(p, patch) {
    setBusyId(p.id)
    const { error } = await supabase.from("profiles").update(patch).eq("id", p.id)
    setBusyId(null)
    if (error) return toast.error(errMsg(error))
    toast.success("Pengguna diperbarui")
    await load()
    if (p.id === user?.id) reloadProfile()
  }

  // Cegah akun terkunci: akun sendiri dan admin aktif terakhir tidak boleh dinonaktifkan atau diturunkan
  const adminAktif = (rows ?? []).filter((r) => r.role === "admin" && r.aktif)
  const terkunci = (p) => p.id === user?.id || (p.role === "admin" && p.aktif && adminAktif.length <= 1)
  const alasan = (p) =>
    p.id === user?.id
      ? "Akun Anda sendiri: tidak bisa dinonaktifkan atau diubah perannya dari sini."
      : "Admin aktif terakhir tidak bisa dinonaktifkan atau diubah perannya."

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Staf bisa mencatat penjualan; hanya admin yang bisa mengubah produk, menghapus transaksi, dan mengelola pengguna."
      >
        <Button onClick={() => setTambah(true)}>
          <UserPlus /> Tambah pengguna
        </Button>
      </PageHeader>

      <Card className="gap-0 divide-y overflow-hidden py-0">
        {galat && rows === null ? (
          <GagalMuat judul="Gagal memuat pengguna" pesan={galat} onRetry={load} />
        ) : rows === null ? (
          <div className="py-10">
            <Spinner className="mx-auto" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="Belum ada pengguna" />
        ) : (
          rows.map((p) => {
            const kunci = terkunci(p)
            return (
              <div key={p.id} className="space-y-3 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground">
                    {(p.nama || "?").trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {p.nama || "(tanpa nama)"}
                      {p.id === user?.id && (
                        <Badge variant="outline" className="ml-2">
                          Anda
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.username ? `@${p.username}` : "Login dengan email"}
                    </p>
                  </div>
                  <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    Aktif
                    <Switch
                      checked={p.aktif}
                      disabled={busyId === p.id || kunci}
                      onCheckedChange={(v) => update(p, { aktif: v })}
                      aria-label="Aktif"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <NativeSelect
                    value={p.role}
                    disabled={busyId === p.id || kunci}
                    onChange={(e) => update(p, { role: e.target.value })}
                    className="h-10 min-w-0 flex-1"
                  >
                    <option value="admin">Admin</option>
                    <option value="staf">Staf</option>
                  </NativeSelect>
                  <Button variant="outline" className="h-10 shrink-0 rounded-xl" onClick={() => setSandiUntuk(p)}>
                    <KeyRound /> Ganti sandi
                  </Button>
                </div>
                {kunci && <p className="text-[11px] text-muted-foreground">{alasan(p)}</p>}
              </div>
            )
          })
        )}
      </Card>

      <TambahDialog open={tambah} onOpenChange={setTambah} onDone={load} />
      <SandiDialog pengguna={sandiUntuk} onOpenChange={(v) => !v && setSandiUntuk(null)} />
    </>
  )
}
