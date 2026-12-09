import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Eye, MessageCircle, ReceiptText, Search, Trash2 } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { bagikanNota } from "@/lib/nota-gambar"
import { METODE_BAYAR, angka, errMsg, isoDate, rupiah, tanggal, tanggalWaktu } from "@/lib/utils"
import { ConfirmDialog, EmptyState, PageHeader, Pagination, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE = 20
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

function firstOfMonth() {
  const d = new Date()
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1))
}

const tglSingkat = (iso) => {
  const [, b, t] = String(iso).split("-")
  return `${t}-${BULAN[Number(b) - 1]}`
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

  async function kirimGambar() {
    try {
      if (await bagikanNota({ tanggal: sale.tanggal, items })) toast.success("Gambar diunduh, lampirkan di WhatsApp")
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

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
            <DialogTitle>{tanggal(sale?.tanggal, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</DialogTitle>
            <DialogDescription>{sale?.metode_bayar || ""}</DialogDescription>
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
            <Button disabled={!items?.length} onClick={kirimGambar}>
              <MessageCircle /> WhatsApp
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

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, totals] = await Promise.all([
        build(
          "id,tanggal,total,metode_bayar,catatan,created_at,customers(nama),profiles!sales_created_by_fkey(nama),sale_items(nama_produk)",
          { count: "exact" },
        )
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false })
          .range(page * PAGE, page * PAGE + PAGE - 1),
        fetchAll(() => build("id,total,customers(nama)").order("id")),
      ])
      if (list.error) throw list.error
      setRows(list.data)
      setCount(list.count ?? 0)
      setSummary({ total: totals.reduce((s, r) => s + Number(r.total || 0), 0), trx: totals.length })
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

  return (
    <>
      <PageHeader title="Penjualan" />

      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Tgl</TableHead>
              <TableHead>Barang</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center">
                  <Spinner className="mx-auto" />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState icon={ReceiptText} title="Belum ada transaksi pada periode ini" />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((s) => {
                const nama = (s.sale_items ?? []).map((i) => i.nama_produk).join(", ")
                const panjang = nama.length > 60
                return (
                  <TableRow key={s.id} className={`cursor-pointer ${loading ? "opacity-60" : ""}`} onClick={() => setDetail(s)}>
                    <TableCell className="align-top font-semibold whitespace-nowrap">{tglSingkat(s.tanggal)}</TableCell>
                    <TableCell className="max-w-0 align-top">
                      <p
                        className="max-h-[3.9em] overflow-hidden text-sm leading-[1.3]"
                        style={panjang ? { WebkitMaskImage: "linear-gradient(to bottom, #000 55%, transparent)", maskImage: "linear-gradient(to bottom, #000 55%, transparent)" } : undefined}
                      >
                        {nama || "-"}
                      </p>
                    </TableCell>
                    <TableCell className="text-right align-top font-bold whitespace-nowrap tabular">{rupiah(s.total)}</TableCell>
                    <TableCell className="align-top">
                      <Eye className="size-4 text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
        <Pagination page={page} pageSize={PAGE} total={count} onPage={setPage} />
      </Card>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-muted-foreground">Filter</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
      </details>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t pt-3">
        <p className="text-sm text-muted-foreground">
          {tanggal(from)} – {tanggal(to)} · {summary.trx.toLocaleString("id-ID")} transaksi
        </p>
        <p className="text-lg font-extrabold tabular">{rupiah(summary.total)}</p>
      </div>

      <DetailDialog sale={detail} onOpenChange={(v) => !v && setDetail(null)} onDeleted={load} />
    </>
  )
}
