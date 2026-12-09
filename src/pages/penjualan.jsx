import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { ChevronRight, Eye, MessageCircle, ReceiptText, Search, Trash2 } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { bagikanNota } from "@/lib/nota-gambar"
import { METODE_BAYAR, angka, errMsg, isoDate, noNota, rupiah, tanggal, tanggalWaktu } from "@/lib/utils"
import { ConfirmDialog, EmptyState, PageHeader, Pagination, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE = 20

function firstOfMonth() {
  const d = new Date()
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1))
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
        <DialogContent className="max-w-2xl overflow-x-hidden">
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
            <div className="min-w-0 divide-y overflow-hidden rounded-xl border">
              {items.map((i) => (
                <div key={i.id} className="min-w-0 px-3.5 py-3">
                  <p className="text-sm leading-snug font-semibold break-words">{i.nama_produk}</p>
                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="tabular">
                        {angka(i.qty)} × {rupiah(i.harga_satuan)}
                      </span>
                      <Badge variant="secondary">{i.kirim ? "Dikirim" : "Dibawa"}</Badge>
                    </p>
                    <p className="shrink-0 text-sm font-bold tabular">{rupiah(i.subtotal)}</p>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 bg-muted/50 px-3.5 py-3 text-sm font-bold">
                <span>Total</span>
                <span className="tabular">{rupiah(sale?.total)}</span>
              </div>
            </div>
          )}

          {sale?.catatan && (
            <p className="rounded-md bg-muted px-3 py-2 text-sm break-words">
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
          "id,tanggal,total,metode_bayar,catatan,created_at,customers(nama),profiles!sales_created_by_fkey(nama),sale_items(count)",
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

  const memuat = loading && rows.length === 0
  const kosong = !loading && rows.length === 0

  return (
    <>
      <PageHeader title="Penjualan" />

      <Card className="min-w-0 gap-0 overflow-hidden py-0">
        {/* HP: daftar ringkas, tidak pernah melebar */}
        <div className="divide-y md:hidden">
          {memuat ? (
            <div className="py-10">
              <Spinner className="mx-auto" />
            </div>
          ) : kosong ? (
            <EmptyState icon={ReceiptText} title="Belum ada transaksi pada periode ini" />
          ) : (
            rows.map((s) => (
              <button
                type="button"
                key={s.id}
                onClick={() => setDetail(s)}
                className={`flex w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-3.5 text-left ${loading ? "opacity-60" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{s.customers?.nama || "Umum"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {tanggal(s.tanggal)} · {s.sale_items?.[0]?.count ?? 0} barang
                  </p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">{noNota(s.id)}</p>
                </div>
                <p className="shrink-0 text-sm font-bold tabular">{rupiah(s.total)}</p>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ))
          )}
        </div>

        {/* Layar lebar: tabel */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                <TableHead>Nota / Pelanggan</TableHead>
                <TableHead>Bayar</TableHead>
                <TableHead className="text-right">Item</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {memuat ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center">
                    <Spinner className="mx-auto" />
                  </TableCell>
                </TableRow>
              ) : kosong ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <EmptyState icon={ReceiptText} title="Belum ada transaksi pada periode ini" />
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((s) => (
                  <TableRow key={s.id} className={`cursor-pointer ${loading ? "opacity-60" : ""}`} onClick={() => setDetail(s)}>
                    <TableCell className="whitespace-nowrap">{tanggal(s.tanggal)}</TableCell>
                    <TableCell className="max-w-0 w-full">
                      <p className="truncate font-semibold">{s.customers?.nama || "Umum"}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{noNota(s.id)}</p>
                    </TableCell>
                    <TableCell>{s.metode_bayar ? <Badge variant="secondary">{s.metode_bayar}</Badge> : "-"}</TableCell>
                    <TableCell className="text-right tabular">{s.sale_items?.[0]?.count ?? 0}</TableCell>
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
        </div>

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
