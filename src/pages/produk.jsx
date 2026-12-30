import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { FileUp, Package, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { errMsg, parseAngka, rupiah } from "@/lib/utils"
import { ConfirmDialog, EmptyState, GagalMuat, PageHeader, Pagination, Spinner } from "@/components/common"
import { useJagaTutup } from "@/components/jaga-tutup"
import { ImportDialog } from "@/components/import-produk"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE = 25

function ProductForm({ open, onOpenChange, product, onSaved }) {
  const [form, setForm] = useState({ nama: "", brand: "", sku: "", harga: "", aktif: true })
  const [busy, setBusy] = useState(false)
  const awal = useRef("")

  useEffect(() => {
    if (open) {
      const f = {
        nama: product?.nama ?? "",
        brand: product?.brand ?? "",
        sku: product?.sku ?? "",
        harga: product?.harga ?? "",
        aktif: product?.aktif ?? true,
      }
      awal.current = JSON.stringify(f)
      setForm(f)
    }
  }, [open, product])

  // ada isian yang belum disimpan? tanya dulu sebelum menutup
  const kotor = open && JSON.stringify(form) !== awal.current
  const { minta, dialog } = useJagaTutup(kotor, () => onOpenChange(false))

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    const harga = parseAngka(form.harga)
    if (!form.nama.trim()) return toast.error("Nama produk wajib diisi")
    if (!(harga >= 0)) return toast.error("Harga tidak valid")
    const payload = {
      nama: form.nama.trim(),
      brand: form.brand.trim() || null,
      sku: form.sku.trim() || null,
      harga,
      aktif: form.aktif,
    }
    setBusy(true)
    const q = product
      ? supabase.from("products").update(payload).eq("id", product.id)
      : supabase.from("products").insert(payload)
    const { error } = await q
    setBusy(false)
    if (error) return toast.error(errMsg(error))
    toast.success(product ? "Produk diperbarui" : "Produk ditambahkan")
    onOpenChange(false)
    onSaved()
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(true) : !busy && minta())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{product ? "Ubah produk" : "Tambah produk"}</DialogTitle>
            <DialogDescription>Kombinasi nama + brand harus unik.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-4">
            <Field label="Nama produk" htmlFor="p-nama">
              <Input id="p-nama" value={form.nama} onChange={set("nama")} autoFocus required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Brand" htmlFor="p-brand">
                <Input id="p-brand" value={form.brand} onChange={set("brand")} />
              </Field>
              <Field label="SKU / kode" htmlFor="p-sku">
                <Input id="p-sku" value={form.sku} onChange={set("sku")} />
              </Field>
            </div>
            <Field label="Harga jual (Rp)" htmlFor="p-harga">
              <Input id="p-harga" inputMode="numeric" value={form.harga} onChange={set("harga")} className="tabular" required />
            </Field>
            <label className="flex items-center gap-3 text-sm font-medium">
              <Switch checked={form.aktif} onCheckedChange={(v) => setForm((f) => ({ ...f, aktif: v }))} />
              Produk aktif (muncul di kasir)
            </label>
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

export default function ProdukPage() {
  const { isAdmin } = useAuth()
  const [q, setQ] = useState("")
  const dq = useDebounce(q.trim(), 300)
  const [status, setStatus] = useState("semua")
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [galat, setGalat] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [toDelete, setToDelete] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setGalat(null)
    try {
      if (dq) {
        const { data, error } = await supabase.rpc("search_products", {
          p_query: dq,
          p_limit: 50,
          p_only_active: status === "aktif",
        })
        if (error) throw error
        const list = status === "nonaktif" ? data.filter((p) => !p.aktif) : data
        setRows(list)
        setCount(list.length)
      } else {
        let query = supabase
          .from("products")
          .select("id,nama,brand,sku,harga,aktif", { count: "exact" })
          .order("nama")
          .range(page * PAGE, page * PAGE + PAGE - 1)
        if (status !== "semua") query = query.eq("aktif", status === "aktif")
        const { data, count: c, error } = await query
        if (error) throw error
        setRows(data)
        setCount(c ?? 0)
      }
    } catch (e) {
      // gagal memuat bukan berarti kosong: tampilkan sebagai kesalahan dengan tombol Muat ulang
      setGalat(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [dq, status, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => setPage(0), [dq, status])

  async function toggleAktif(p, aktif) {
    setRows((rs) => rs.map((r) => (r.id === p.id ? { ...r, aktif } : r)))
    const { error } = await supabase.from("products").update({ aktif }).eq("id", p.id)
    if (error) {
      toast.error(errMsg(error))
      load()
    }
  }

  async function hapus() {
    const { error } = await supabase.from("products").delete().eq("id", toDelete.id)
    if (error) {
      toast.error(errMsg(error))
      return false
    }
    toast.success("Produk dihapus")
    load()
  }

  return (
    <>
      <PageHeader title="Produk">
        {isAdmin && (
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileUp /> Impor
            </Button>
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <Plus /> Tambah
            </Button>
          </>
        )}
      </PageHeader>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, brand, atau kode…" className="pl-9" />
          </div>
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
            <option value="semua">Semua status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </NativeSelect>
        </div>

        {dq && !galat && (
          <p className="border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
            Menampilkan maksimal 50 hasil paling relevan untuk “{dq}”.
          </p>
        )}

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
              <TableHead>Nama produk</TableHead>
              <TableHead className="hidden md:table-cell">Brand</TableHead>
              <TableHead className="hidden lg:table-cell">SKU</TableHead>
              <TableHead className="text-right">Harga</TableHead>
              <TableHead>Status</TableHead>
              {isAdmin && <TableHead className="w-24" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {galat && rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <GagalMuat judul="Gagal memuat produk" pesan={galat} onRetry={load} />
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
                  <EmptyState icon={Package} title="Produk tidak ditemukan" />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((p) => (
                <TableRow key={p.id} className={loading ? "opacity-60" : ""}>
                  <TableCell>
                    <p className="font-semibold">{p.nama}</p>
                    <p className="text-xs text-muted-foreground md:hidden">{p.brand}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{p.brand || "-"}</TableCell>
                  <TableCell className="hidden font-mono text-xs lg:table-cell">{p.sku || "-"}</TableCell>
                  <TableCell className="text-right font-bold whitespace-nowrap tabular">{rupiah(p.harga)}</TableCell>
                  <TableCell>
                    {isAdmin ? (
                      <Switch checked={p.aktif} onCheckedChange={(v) => toggleAktif(p, v)} aria-label="Aktif" />
                    ) : (
                      <Badge variant={p.aktif ? "success" : "secondary"}>{p.aktif ? "Aktif" : "Nonaktif"}</Badge>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Ubah"
                          onClick={() => {
                            setEditing(p)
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
                          onClick={() => setToDelete(p)}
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
        {!dq && <Pagination page={page} pageSize={PAGE} total={count} onPage={setPage} />}
      </Card>

      <ProductForm open={formOpen} onOpenChange={setFormOpen} product={editing} onSaved={load} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onDone={load} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title="Hapus produk?"
        description={`“${toDelete?.nama}” akan dihapus permanen. Riwayat penjualan tetap tersimpan. Pertimbangkan menonaktifkan saja.`}
        confirmText="Hapus"
        destructive
        onConfirm={hapus}
      />
    </>
  )
}
