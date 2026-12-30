import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Pencil, Plus, Search, Trash2, Users } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { errMsg, rupiah, tanggal } from "@/lib/utils"
import { ConfirmDialog, EmptyState, GagalMuat, PageHeader, Pagination, Spinner } from "@/components/common"
import { useJagaTutup } from "@/components/jaga-tutup"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE = 20

function CustomerForm({ open, onOpenChange, customer, onSaved }) {
  const [nama, setNama] = useState("")
  const [kontak, setKontak] = useState("")
  const [busy, setBusy] = useState(false)
  const awal = useRef("")

  useEffect(() => {
    if (open) {
      const n = customer?.nama ?? ""
      const k = customer?.kontak ?? ""
      awal.current = JSON.stringify([n, k])
      setNama(n)
      setKontak(k)
    }
  }, [open, customer])

  // ada isian yang belum disimpan? tanya dulu sebelum menutup
  const kotor = open && JSON.stringify([nama, kontak]) !== awal.current
  const { minta, dialog } = useJagaTutup(kotor, () => onOpenChange(false))

  async function submit(e) {
    e.preventDefault()
    if (!nama.trim()) return toast.error("Nama wajib diisi")
    setBusy(true)
    const payload = { nama: nama.trim(), kontak: kontak.trim() || null }
    const { error } = customer
      ? await supabase.from("customers").update(payload).eq("id", customer.id)
      : await supabase.from("customers").insert(payload)
    setBusy(false)
    if (error) return toast.error(errMsg(error))
    toast.success(customer ? "Pelanggan diperbarui" : "Pelanggan ditambahkan")
    onOpenChange(false)
    onSaved()
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(true) : !busy && minta())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{customer ? "Ubah pelanggan" : "Tambah pelanggan"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-4">
            <Field label="Nama" htmlFor="c-nama">
              <Input id="c-nama" value={nama} onChange={(e) => setNama(e.target.value)} autoFocus required />
            </Field>
            <Field label="Kontak" htmlFor="c-kontak">
              <Input id="c-kontak" value={kontak} onChange={(e) => setKontak(e.target.value)} />
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={minta} disabled={busy}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy && <Spinner />} Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  )
}

export default function PelangganPage() {
  const { isAdmin } = useAuth()
  const [q, setQ] = useState("")
  const dq = useDebounce(q.trim(), 300)
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [galat, setGalat] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setGalat(null)
    let query = supabase
      .from("customer_stats")
      .select("*", { count: "exact" })
      .order("total_belanja", { ascending: false })
      .order("nama")
      .range(page * PAGE, page * PAGE + PAGE - 1)
    if (dq) query = query.ilike("nama", `%${dq}%`)
    const { data, count: c, error } = await query
    setLoading(false)
    // gagal memuat bukan berarti kosong: tampilkan sebagai kesalahan dengan tombol Muat ulang
    if (error) return setGalat(errMsg(error))
    setRows(data)
    setCount(c ?? 0)
  }, [dq, page])

  useEffect(() => {
    load()
  }, [load])
  useEffect(() => setPage(0), [dq])

  async function hapus() {
    const { error } = await supabase.from("customers").delete().eq("id", toDelete.id)
    if (error) {
      toast.error(errMsg(error))
      return false
    }
    toast.success("Pelanggan dihapus")
    load()
  }

  return (
    <>
      <PageHeader title="Pelanggan">
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus /> Tambah
        </Button>
      </PageHeader>

      <Card className="overflow-hidden">
        <div className="border-b p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama pelanggan…" className="pl-9" />
          </div>
        </div>

        {/* pembaruan gagal, tetapi data lama masih ada */}
        {galat && rows.length > 0 && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 border-b bg-destructive/5 px-4 py-2 text-xs text-destructive"
          >
            <span>Gagal memperbarui. Data di bawah mungkin belum terbaru.</span>
            <button type="button" onClick={load} className="cursor-pointer font-semibold underline">
              Muat ulang
            </button>
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead className="hidden md:table-cell">Kontak</TableHead>
              <TableHead className="text-right">Transaksi</TableHead>
              <TableHead className="text-right">Total belanja</TableHead>
              <TableHead className="hidden sm:table-cell">Terakhir beli</TableHead>
              {isAdmin && <TableHead className="w-24" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {galat && rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <GagalMuat judul="Gagal memuat pelanggan" pesan={galat} onRetry={load} />
                </TableCell>
              </TableRow>
            ) : loading && rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <Spinner className="mx-auto" />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState icon={Users} title="Belum ada pelanggan" />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold">{c.nama}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{c.kontak || "-"}</TableCell>
                  <TableCell className="text-right tabular">{c.jumlah_transaksi}</TableCell>
                  <TableCell className="text-right font-bold whitespace-nowrap tabular">{rupiah(c.total_belanja)}</TableCell>
                  <TableCell className="hidden sm:table-cell">{c.terakhir_beli ? tanggal(c.terakhir_beli) : "-"}</TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Ubah"
                          onClick={() => {
                            setEditing(c)
                            setFormOpen(true)
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Hapus"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setToDelete(c)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Pagination page={page} pageSize={PAGE} total={count} onPage={setPage} />
      </Card>

      <CustomerForm open={formOpen} onOpenChange={setFormOpen} customer={editing} onSaved={load} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title="Hapus pelanggan?"
        description={
          toDelete?.jumlah_transaksi
            ? `“${toDelete?.nama}” punya ${toDelete.jumlah_transaksi} transaksi sehingga tidak bisa dihapus.`
            : `“${toDelete?.nama}” akan dihapus permanen.`
        }
        confirmText="Hapus"
        destructive
        onConfirm={hapus}
      />
    </>
  )
}
