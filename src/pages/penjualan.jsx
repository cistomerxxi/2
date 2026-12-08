import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Copy, Eye, FileDown, FileSpreadsheet, MessageCircle, Printer, ReceiptText, Search, Trash2 } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { exportExcel, exportPdf, notaPdf } from "@/lib/export"
import { METODE_BAYAR, angka, errMsg, isoDate, noNota, rupiah, tanggal, tanggalWaktu } from "@/lib/utils"
import { ConfirmDialog, EmptyState, PageHeader, Pagination, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const PAGE = 20

function firstOfMonth() {
  const d = new Date()
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1))
}

const rpWa = (n) => `Rp.${Math.round(Number(n)).toLocaleString("id-ID")}`

function teksWa(items, total) {
  const baris = items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    return `*${i.nama_produk}${brand}* # [${Number(i.qty)}pcs] _${rpWa(i.subtotal)}_`
  })
  return [...baris, `Total: *${rpWa(total)}*`].join("\n")
}

async function salin(teks) {
  try {
    await navigator.clipboard.writeText(teks)
    toast.success("Teks disalin")
  } catch {
    toast.error("Gagal menyalin teks")
  }
}

function DetailDialog({ sale, onOpenChange, onDeleted }) {
  const { isAdmin } = useAuth()
  const [items, setItems] = useState(null)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    setItems(null)
    if (!sale) return
    let aktif = true
    async function muat() {
      const { data, error } = await supabase.from("sale_items").select("*").eq("sale_id", sale.id).order("id")
      if (error) toast.error(errMsg(error))
      const rows = data ?? []
      const ids = rows.map((i) => i.product_id).filter(Boolean)
      const { data: produk } = ids.length
        ? await supabase.from("products").select("id,brand").in("id", ids)
        : { data: [] }
      const brand = new Map((produk ?? []).map((p) => [p.id, p.brand]))
      if (aktif) setItems(rows.map((i) => ({ ...i, brand: brand.get(i.product_id) })))
    }
    muat()
    return () => {
      aktif = false
    }
  }, [sale])

  const nota = () =>
    notaPdf({
      id: sale.id,
      tanggal: sale.tanggal,
      pelanggan: sale.customers?.nama,
      metode_bayar: sale.metode_bayar,
      catatan: sale.catatan,
      kasir: sale.profiles?.nama,
      items,
    })

  async function hapus() {
    const { error } = await supabase.from("sales").delete().eq("id", sale.id)
    if (error) {
      toast.error(errMsg(error))
      return false
    }
    toast.success("Transaksi dihapus")
    onOpenChange(false)
    onDeleted()
  }

  return (
    <>
      <Dialog open={!!sale} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{noNota(sale?.id)}</DialogTitle>
            <DialogDescription>
              {tanggal(sale?.tanggal, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              {" · "}
              {sale?.customers?.nama || "Pelanggan umum"}
              {sale?.metode_bayar ? ` · ${sale.metode_bayar}` : ""}
            </DialogDescription>
          </DialogHeader>

          {items === null ? (
            <Spinner className="mx-auto my-6" />
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produk</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Harga</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium">{i.nama_produk}</TableCell>
                      <TableCell className="text-right tabular">{angka(i.qty)}</TableCell>
                      <TableCell className="text-right tabular">{rupiah(i.harga_satuan)}</TableCell>
                      <TableCell className="text-right font-semibold tabular">{rupiah(i.subtotal)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3}>Total</TableCell>
                    <TableCell className="text-right tabular">{rupiah(sale?.total)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}

          {sale?.catatan && (
            <p className="rounded-md bg-muted px-3 py-2 text-sm">
              <span className="font-semibold">Catatan:</span> {sale.catatan}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Dicatat {tanggalWaktu(sale?.created_at)}
            {sale?.profiles?.nama ? ` oleh ${sale.profiles.nama}` : ""}
          </p>

          <DialogFooter>
            {isAdmin && (
              <Button variant="ghost" className="text-destructive sm:mr-auto" onClick={() => setConfirm(true)}>
                <Trash2 /> Hapus
              </Button>
            )}
            <Button variant="outline" onClick={() => salin(teksWa(items, sale.total))} disabled={!items?.length}>
              <Copy /> Salin teks
            </Button>
            <Button
              variant="outline"
              disabled={!items?.length}
              onClick={() =>
                window.open(`https://wa.me/?text=${encodeURIComponent(teksWa(items, sale.total))}`, "_blank", "noopener")
              }
            >
              <MessageCircle /> WhatsApp
            </Button>
            <Button onClick={nota} disabled={!items?.length}>
              <Printer /> Cetak nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Hapus transaksi?"
        description="Transaksi beserta seluruh itemnya akan dihapus permanen."
        confirmText="Hapus"
        destructive
        onConfirm={hapus}
      />
    </>
  )
}

export default function PenjualanPage() {
  const [from, setFrom] = useState(firstOfMonth())
  const [to, setTo] = useState(isoDate())
  const [metode, setMetode] = useState("")
  const [q, setQ] = useState("")
  const dq = useDebounce(q.trim(), 300)
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [summary, setSummary] = useState({ total: 0, trx: 0 })
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [detail, setDetail] = useState(null)

  const build = useCallback(
    (select, opts) => {
      const sel = dq ? select.replace("customers(nama)", "customers!inner(nama)") : select
      let query = supabase.from("sales").select(sel, opts)
      if (from) query = query.gte("tanggal", from)
      if (to) query = query.lte("tanggal", to)
      if (metode) query = query.eq("metode_bayar", metode)
      if (dq) query = query.ilike("customers.nama", `%${dq}%`)
      return query
    },
    [from, to, metode, dq],
  )

  const SELECT =
    "id,tanggal,total,metode_bayar,catatan,created_at,customers(nama),profiles!sales_created_by_fkey(nama),sale_items(count)"

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, totals] = await Promise.all([
        build(SELECT, { count: "exact" })
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false })
          .range(page * PAGE, page * PAGE + PAGE - 1),
        fetchAll(() => build("id,total,customers(nama)").order("id")),
      ])
      if (list.error) throw list.error
      setRows(list.data)
      setCount(list.count ?? 0)
      setSummary({
        total: totals.reduce((s, r) => s + Number(r.total || 0), 0),
        trx: totals.length,
      })
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [build, page])

  useEffect(() => {
    load()
  }, [load])
  useEffect(() => setPage(0), [from, to, metode, dq])

  const periode = `${tanggal(from)} – ${tanggal(to)}`

  async function doExport(kind) {
    setExporting(true)
    try {
      const all = await fetchAll(() =>
        build(
          "id,tanggal,total,metode_bayar,catatan,customers(nama),profiles!sales_created_by_fkey(nama),sale_items(nama_produk,qty,harga_satuan,subtotal)",
        )
          .order("tanggal")
          .order("id"),
      )
      const stamp = `${from}_${to}`
      if (kind === "xlsx") {
        await exportExcel(`penjualan-${stamp}.xlsx`, [
          {
            name: "Transaksi",
            columns: [
              { header: "No. Nota", key: "nota", width: 16 },
              { header: "Tanggal", key: "tanggal", width: 12, numFmt: "dd/mm/yyyy" },
              { header: "Pelanggan", key: "pelanggan", width: 28 },
              { header: "Metode bayar", key: "metode", width: 14 },
              { header: "Jumlah item", key: "item", width: 12 },
              { header: "Total", key: "total", width: 16, numFmt: "#,##0" },
              { header: "Kasir", key: "kasir", width: 18 },
              { header: "Catatan", key: "catatan", width: 30 },
            ],
            rows: all.map((s) => ({
              nota: noNota(s.id),
              tanggal: new Date(`${s.tanggal}T00:00:00Z`),
              pelanggan: s.customers?.nama ?? "Umum",
              metode: s.metode_bayar ?? "",
              item: s.sale_items.length,
              total: Number(s.total),
              kasir: s.profiles?.nama ?? "",
              catatan: s.catatan ?? "",
            })),
          },
          {
            name: "Detail item",
            columns: [
              { header: "No. Nota", key: "nota", width: 16 },
              { header: "Tanggal", key: "tanggal", width: 12, numFmt: "dd/mm/yyyy" },
              { header: "Produk", key: "produk", width: 50 },
              { header: "Qty", key: "qty", width: 8 },
              { header: "Harga satuan", key: "harga", width: 16, numFmt: "#,##0" },
              { header: "Subtotal", key: "subtotal", width: 16, numFmt: "#,##0" },
            ],
            rows: all.flatMap((s) =>
              s.sale_items.map((i) => ({
                nota: noNota(s.id),
                tanggal: new Date(`${s.tanggal}T00:00:00Z`),
                produk: i.nama_produk,
                qty: Number(i.qty),
                harga: Number(i.harga_satuan),
                subtotal: Number(i.subtotal),
              })),
            ),
          },
        ])
      } else {
        const total = all.reduce((s, r) => s + Number(r.total), 0)
        await exportPdf({
          filename: `laporan-penjualan-${stamp}.pdf`,
          title: "Laporan Penjualan",
          subtitle: `Periode ${periode} · ${all.length} transaksi`,
          columns: [
            { header: "Tanggal", dataKey: "tanggal" },
            { header: "No. Nota", dataKey: "nota" },
            { header: "Pelanggan", dataKey: "pelanggan" },
            { header: "Bayar", dataKey: "metode" },
            { header: "Item", dataKey: "item", align: "right" },
            { header: "Total", dataKey: "total", align: "right" },
          ],
          rows: all.map((s) => ({
            tanggal: tanggal(s.tanggal),
            nota: noNota(s.id),
            pelanggan: s.customers?.nama ?? "Umum",
            metode: s.metode_bayar ?? "-",
            item: s.sale_items.length,
            total: rupiah(s.total),
          })),
          foot: { tanggal: "TOTAL", nota: "", pelanggan: "", metode: "", item: "", total: rupiah(total) },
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
      <PageHeader title="Penjualan" description="Riwayat transaksi, nota, dan laporan.">
        <Button variant="outline" onClick={() => doExport("xlsx")} disabled={exporting}>
          {exporting ? <Spinner /> : <FileSpreadsheet />} Excel
        </Button>
        <Button variant="outline" onClick={() => doExport("pdf")} disabled={exporting}>
          <FileDown /> Laporan PDF
        </Button>
      </PageHeader>

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="py-4">
            <p className="text-sm text-muted-foreground">Total omzet periode ini</p>
            <p className="text-2xl font-extrabold tabular">{rupiah(summary.total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-sm text-muted-foreground">Jumlah transaksi</p>
            <p className="text-2xl font-extrabold tabular">{summary.trx.toLocaleString("id-ID")}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Dari">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Sampai">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Metode bayar">
            <NativeSelect value={metode} onChange={(e) => setMetode(e.target.value)}>
              <option value="">Semua</option>
              {METODE_BAYAR.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Pelanggan">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama pelanggan" className="pl-9" />
            </div>
          </Field>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tanggal</TableHead>
              <TableHead>Nota / Pelanggan</TableHead>
              <TableHead className="hidden md:table-cell">Bayar</TableHead>
              <TableHead className="hidden sm:table-cell text-right">Item</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-12" />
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
                  <EmptyState icon={ReceiptText} title="Belum ada transaksi pada periode ini" />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((s) => (
                <TableRow
                  key={s.id}
                  className={`cursor-pointer ${loading ? "opacity-60" : ""}`}
                  onClick={() => setDetail(s)}
                >
                  <TableCell className="whitespace-nowrap">{tanggal(s.tanggal)}</TableCell>
                  <TableCell>
                    <p className="font-semibold">{s.customers?.nama || "Umum"}</p>
                    <p className="font-mono text-xs text-muted-foreground">{noNota(s.id)}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {s.metode_bayar ? <Badge variant="secondary">{s.metode_bayar}</Badge> : "-"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right tabular">
                    {s.sale_items?.[0]?.count ?? 0}
                  </TableCell>
                  <TableCell className="text-right font-bold whitespace-nowrap tabular">{rupiah(s.total)}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" aria-label="Detail">
                      <Eye />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Pagination page={page} pageSize={PAGE} total={count} onPage={setPage} />
      </Card>

      <DetailDialog sale={detail} onOpenChange={(v) => !v && setDetail(null)} onDeleted={load} />
    </>
  )
}
