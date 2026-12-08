import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  FileDown,
  FileSpreadsheet,
  FileUp,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { exportExcel, exportPdf, readExcel } from "@/lib/export"
import { errMsg, isoDate, parseAngka, rupiah } from "@/lib/utils"
import { ConfirmDialog, EmptyState, PageHeader, Pagination, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const PAGE = 25

function ProductForm({ open, onOpenChange, product, onSaved }) {
  const [form, setForm] = useState({ nama: "", brand: "", sku: "", harga: "", aktif: true })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open)
      setForm({
        nama: product?.nama ?? "",
        brand: product?.brand ?? "",
        sku: product?.sku ?? "",
        harga: product?.harga ?? "",
        aktif: product?.aktif ?? true,
      })
  }, [open, product])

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
    <Dialog open={open} onOpenChange={onOpenChange}>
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
            <Input
              id="p-harga"
              inputMode="numeric"
              value={form.harga}
              onChange={set("harga")}
              className="tabular"
              required
            />
          </Field>
          <label className="flex items-center gap-3 text-sm font-medium">
            <Switch checked={form.aktif} onCheckedChange={(v) => setForm((f) => ({ ...f, aktif: v }))} />
            Produk aktif (muncul di kasir)
          </label>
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

const ALIAS = {
  nama: ["nama", "nama produk", "nama_produk", "produk", "name", "nama barang"],
  brand: ["brand", "merk", "merek"],
  harga: ["harga", "harga jual", "price", "harga_jual"],
}
const pickCol = (row, key) => {
  for (const a of ALIAS[key]) if (row[a] !== undefined) return row[a]
  return undefined
}

function ImportDialog({ open, onOpenChange, onDone }) {
  const [parsed, setParsed] = useState(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!open) {
      setParsed(null)
      setProgress(0)
    }
  }, [open])

  async function onFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { rows } = await readExcel(file)
      const valid = []
      const errors = []
      for (const r of rows) {
        const nama = String(pickCol(r, "nama") ?? "").trim()
        const brand = String(pickCol(r, "brand") ?? "").trim()
        const harga = parseAngka(pickCol(r, "harga"))
        if (!nama) errors.push(`Baris ${r.__row}: nama kosong`)
        else if (!(harga >= 0)) errors.push(`Baris ${r.__row}: harga tidak valid`)
        else valid.push({ nama, brand, harga })
      }
      setParsed({ name: file.name, valid, errors })
    } catch (err) {
      toast.error(`Gagal membaca file: ${errMsg(err)}`)
    }
  }

  async function run() {
    const CHUNK = 500
    let baru = 0
    let diperbarui = 0
    setBusy(true)
    try {
      for (let i = 0; i < parsed.valid.length; i += CHUNK) {
        const { data, error } = await supabase.rpc("import_products", {
          p_rows: parsed.valid.slice(i, i + CHUNK),
        })
        if (error) throw error
        baru += data?.baru ?? 0
        diperbarui += data?.diperbarui ?? 0
        setProgress(Math.min(100, Math.round(((i + CHUNK) / parsed.valid.length) * 100)))
      }
      toast.success(`Impor selesai: ${baru} produk baru, ${diperbarui} harga diperbarui`)
      onOpenChange(false)
      onDone()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  function template() {
    exportExcel("template-impor-produk.xlsx", [
      {
        name: "Produk",
        columns: [
          { header: "nama", key: "nama", width: 50 },
          { header: "brand", key: "brand", width: 20 },
          { header: "harga", key: "harga", width: 16, numFmt: "#,##0" },
        ],
        rows: [
          { nama: "TOTO KRAN WASTAFEL TX116LU", brand: "TOTO", harga: 2023000 },
          { nama: "VOLK JET SHOWER A-147 IVORY", brand: "VOLK", harga: 55000 },
        ],
      },
    ])
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Impor produk dari Excel</DialogTitle>
          <DialogDescription>
            Kolom wajib: <b>nama</b>, <b>harga</b>; opsional <b>brand</b>. Produk dengan nama + brand
            yang sama akan diperbarui harganya.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Button variant="outline" onClick={template} className="w-fit">
            <FileSpreadsheet /> Unduh template
          </Button>
          <Input type="file" accept=".xlsx" onChange={onFile} disabled={busy} />
          {parsed && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="font-semibold">{parsed.name}</p>
              <p className="mt-1">
                <span className="font-bold text-emerald-700">{parsed.valid.length}</span> baris siap
                diimpor
                {parsed.errors.length > 0 && (
                  <>
                    , <span className="font-bold text-destructive">{parsed.errors.length}</span> dilewati
                  </>
                )}
              </p>
              {parsed.errors.length > 0 && (
                <ul className="mt-2 max-h-28 list-disc overflow-y-auto pl-5 text-xs text-muted-foreground">
                  {parsed.errors.slice(0, 30).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {busy && (
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Batal
          </Button>
          <Button onClick={run} disabled={busy || !parsed?.valid.length}>
            {busy ? <Spinner /> : <FileUp />} Impor {parsed?.valid.length ?? 0} produk
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
  const [exporting, setExporting] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [toDelete, setToDelete] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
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
      toast.error(errMsg(e))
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

  async function getAll() {
    return fetchAll(() => {
      let query = supabase.from("products").select("nama,brand,sku,harga,aktif").order("nama")
      if (status !== "semua") query = query.eq("aktif", status === "aktif")
      return query
    })
  }

  async function doExport(kind) {
    setExporting(true)
    try {
      const all = await getAll()
      const stamp = isoDate()
      if (kind === "xlsx") {
        await exportExcel(`produk-${stamp}.xlsx`, [
          {
            name: "Produk",
            columns: [
              { header: "nama", key: "nama", width: 55 },
              { header: "brand", key: "brand", width: 20 },
              { header: "sku", key: "sku", width: 18 },
              { header: "harga", key: "harga", width: 16, numFmt: "#,##0" },
              { header: "aktif", key: "aktif", width: 8 },
            ],
            rows: all.map((p) => ({ ...p, harga: Number(p.harga), aktif: p.aktif ? "Ya" : "Tidak" })),
          },
        ])
      } else {
        await exportPdf({
          filename: `produk-${stamp}.pdf`,
          title: "Daftar Produk",
          subtitle: `${all.length.toLocaleString("id-ID")} produk`,
          columns: [
            { header: "No", dataKey: "no", align: "right" },
            { header: "Nama produk", dataKey: "nama" },
            { header: "Brand", dataKey: "brand" },
            { header: "Harga", dataKey: "harga", align: "right" },
          ],
          rows: all.map((p, i) => ({ no: i + 1, nama: p.nama, brand: p.brand ?? "", harga: rupiah(p.harga) })),
        })
      }
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader title="Produk" description="Katalog produk dari tabel products di Supabase.">
        <Button variant="outline" onClick={() => doExport("xlsx")} disabled={exporting}>
          {exporting ? <Spinner /> : <FileSpreadsheet />} Excel
        </Button>
        <Button variant="outline" onClick={() => doExport("pdf")} disabled={exporting}>
          <FileDown /> PDF
        </Button>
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
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama, brand, atau kode…"
              className="pl-9"
            />
          </div>
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
            <option value="semua">Semua status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </NativeSelect>
        </div>

        {dq && (
          <p className="border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
            Menampilkan maksimal 50 hasil paling relevan untuk “{dq}”.
          </p>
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
            {loading && rows.length === 0 ? (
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
                      <Switch
                        checked={p.aktif}
                        onCheckedChange={(v) => toggleAktif(p, v)}
                        aria-label="Aktif"
                      />
                    ) : (
                      <Badge variant={p.aktif ? "success" : "secondary"}>
                        {p.aktif ? "Aktif" : "Nonaktif"}
                      </Badge>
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
