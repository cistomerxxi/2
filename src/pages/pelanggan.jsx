import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Users } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { exportExcel } from "@/lib/export"
import { errMsg, isoDate, rupiah, tanggal } from "@/lib/utils"
import { ConfirmDialog, EmptyState, PageHeader, Pagination, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const PAGE = 20

function CustomerForm({ open, onOpenChange, customer, onSaved }) {
  const [nama, setNama] = useState("")
  const [kontak, setKontak] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setNama(customer?.nama ?? "")
      setKontak(customer?.kontak ?? "")
    }
  }, [open, customer])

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{customer ? "Ubah pelanggan" : "Tambah pelanggan"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Nama" htmlFor="c-nama">
            <Input id="c-nama" value={nama} onChange={(e) => setNama(e.target.value)} autoFocus required />
          </Field>
          <Field label="Kontak" htmlFor="c-kontak" hint="No. HP, email, atau alamat">
            <Input id="c-kontak" value={kontak} onChange={(e) => setKontak(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />} Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    let query = supabase
      .from("customer_stats")
      .select("*", { count: "exact" })
      .order("total_belanja", { ascending: false })
      .order("nama")
      .range(page * PAGE, page * PAGE + PAGE - 1)
    if (dq) query = query.ilike("nama", `%${dq}%`)
    const { data, count: c, error } = await query
    setLoading(false)
    if (error) return toast.error(errMsg(error))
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

  async function exportXlsx() {
    try {
      const all = await fetchAll(() => supabase.from("customer_stats").select("*").order("nama"))
      await exportExcel(`pelanggan-${isoDate()}.xlsx`, [
        {
          name: "Pelanggan",
          columns: [
            { header: "Nama", key: "nama", width: 30 },
            { header: "Kontak", key: "kontak", width: 24 },
            { header: "Jumlah transaksi", key: "jumlah_transaksi", width: 16 },
            { header: "Total belanja", key: "total_belanja", width: 18, numFmt: "#,##0" },
            { header: "Terakhir beli", key: "terakhir_beli", width: 14 },
          ],
          rows: all.map((c) => ({
            ...c,
            total_belanja: Number(c.total_belanja),
            terakhir_beli: c.terakhir_beli ? tanggal(c.terakhir_beli) : "",
          })),
        },
      ])
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  return (
    <>
      <PageHeader title="Pelanggan" description="Diurutkan dari total belanja terbesar.">
        <Button variant="outline" onClick={exportXlsx}>
          <FileSpreadsheet /> Excel
        </Button>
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
            {loading && rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <Spinner className="mx-auto" />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState icon={Users} title="Belum ada pelanggan">
                    Pelanggan otomatis tercatat saat namanya diisi di halaman Kasir.
                  </EmptyState>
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
