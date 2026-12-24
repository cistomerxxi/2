import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { ChevronRight, CirclePlus, Eye, MessageCircle, Minus, Pencil, Plus, ReceiptText, Search, Trash2, X } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { bagikanNota } from "@/lib/nota-gambar"
import { METODE_BAYAR, angka, errMsg, isoDate, noNota, rupiah, tanggal, tanggalWaktu } from "@/lib/utils"
import { ConfirmDialog, EmptyState, PageHeader, Pagination, Spinner } from "@/components/common"
import { ProductPicker } from "@/components/product-picker"
import { LabelAmbil, PilihAmbil } from "@/components/pilih-ambil"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE = 20
const ribuan = (n) => (n === "" ? "" : Number(n).toLocaleString("id-ID"))
const digit = (s) => s.replace(/\D/g, "")
const newKey = () => `k${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

/** Tanggal 1 bulan ini */
function firstOfMonth() {
  const d = new Date()
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1))
}

/** Tanggal terakhir bulan ini (28–31) */
function lastOfMonth() {
  const d = new Date()
  return isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))
}

/** Ringkasan isi transaksi untuk judul daftar: nama barang pertama + jumlah barang lainnya */
function ringkas(s) {
  const nama = (s.sale_items ?? []).map((i) => i.nama_produk).filter(Boolean)
  return { pertama: nama[0] || "Tanpa barang", lain: Math.max(0, nama.length - 1), jumlah: (s.sale_items ?? []).length }
}

/** Satu baris barang saat mengedit transaksi (sama dengan baris keranjang di halaman Catat) */
function BarisEdit({ item, editHarga, setEditHarga, onChange, onRemove }) {
  return (
    <div className="min-w-0 space-y-2 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {item.manual ? (
            <Input
              value={item.nama_produk}
              onChange={(e) => onChange({ nama_produk: e.target.value })}
              placeholder="Nama item"
              className="h-9 text-sm"
            />
          ) : (
            <p className="line-clamp-2 text-xs leading-snug font-semibold">{item.nama_produk}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Hapus item"
          className="-mt-1.5 -mr-2 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
          onClick={onRemove}
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="flex h-9 shrink-0 items-center rounded-xl border bg-background">
          <span className="pr-0.5 pl-2.5 text-[11px] text-muted-foreground">pcs</span>
          <button
            type="button"
            aria-label="Kurangi"
            className="grid h-9 w-7 cursor-pointer place-items-center"
            onClick={() => onChange({ qty: Math.max(1, Number(item.qty) - 1) })}
          >
            <Minus className="size-3.5" />
          </button>
          <input
            inputMode="numeric"
            aria-label="Qty"
            value={item.qty}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange({ qty: digit(e.target.value) })}
            className="w-6 bg-transparent text-center text-sm font-semibold outline-none tabular"
          />
          <button
            type="button"
            aria-label="Tambah"
            className="grid h-9 w-7 cursor-pointer place-items-center"
            onClick={() => onChange({ qty: Number(item.qty) + 1 })}
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        {/* satu harga: tampil total barang, saat diketuk mengubah harga satuan */}
        <label className="flex h-9 min-w-0 flex-1 items-center gap-1 rounded-xl border bg-background px-2 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
          <span className="text-[11px] text-muted-foreground">Rp</span>
          <input
            inputMode="numeric"
            aria-label="Harga"
            placeholder="Harga"
            value={ribuan(editHarga === item.key || item.harga_satuan === "" ? item.harga_satuan : Number(item.qty) * Number(item.harga_satuan))}
            onFocus={() => setEditHarga(item.key)}
            onBlur={() => setEditHarga(null)}
            onChange={(e) => onChange({ harga_satuan: digit(e.target.value) })}
            className="min-w-0 flex-1 bg-transparent text-right text-xs font-bold outline-none tabular"
          />
        </label>
        <PilihAmbil kirim={item.kirim} onChange={(kirim) => onChange({ kirim })} />
      </div>
    </div>
  )
}

function DetailDialog({ sale, onOpenChange, onDeleted, onChanged }) {
  const { isAdmin } = useAuth()
  const [items, setItems] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [draft, setDraft] = useState(null) // null = mode lihat, objek = mode ubah
  const [editHarga, setEditHarga] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setItems(null)
    setDraft(null)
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

  // ---------- mode ubah ----------
  function mulaiUbah() {
    setDraft({
      tanggal: sale.tanggal,
      catatan: sale.catatan || "",
      items: items.map((i) => ({
        key: i.id,
        product_id: i.product_id,
        nama_produk: i.nama_produk,
        qty: Number(i.qty),
        harga_satuan: Number(i.harga_satuan),
        kirim: !!i.kirim,
        manual: !i.product_id,
      })),
    })
  }

  const ubahItem = (key, patch) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }))
  const hapusItem = (key) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.key !== key) }))
  const tambahProduk = (p) =>
    setDraft((d) =>
      d.items.some((i) => i.product_id === p.id)
        ? { ...d, items: d.items.map((i) => (i.product_id === p.id ? { ...i, qty: Number(i.qty) + 1 } : i)) }
        : {
            ...d,
            items: [
              ...d.items,
              { key: newKey(), product_id: p.id, nama_produk: p.nama, qty: 1, harga_satuan: Number(p.harga), kirim: false, manual: false },
            ],
          },
    )
  const tambahManual = () =>
    setDraft((d) => ({
      ...d,
      items: [...d.items, { key: newKey(), product_id: null, nama_produk: "", qty: 1, harga_satuan: "", kirim: false, manual: true }],
    }))

  const totalDraft = draft ? draft.items.reduce((s, i) => s + Number(i.qty) * Number(i.harga_satuan), 0) : 0

  async function simpanUbah() {
    if (!draft.tanggal) return toast.error("Tanggal wajib diisi")
    if (draft.items.length === 0) return toast.error("Minimal satu barang")
    if (draft.items.some((i) => !i.nama_produk.trim())) return toast.error("Nama item wajib diisi")
    if (draft.items.some((i) => !(Number(i.qty) > 0))) return toast.error("Qty harus lebih dari 0")
    if (draft.items.some((i) => i.harga_satuan === "")) return toast.error("Harga wajib diisi")

    setSaving(true)
    const { error } = await supabase.rpc("update_sale", {
      p_id: sale.id,
      p_tanggal: draft.tanggal,
      p_catatan: draft.catatan.trim() || null,
      p_items: draft.items.map((i) => ({
        product_id: i.product_id,
        nama_produk: i.nama_produk.trim(),
        qty: Number(i.qty),
        harga_satuan: Number(i.harga_satuan),
        kirim: !!i.kirim,
      })),
    })
    setSaving(false)
    if (error) return toast.error(errMsg(error))
    toast.success("Perubahan disimpan")
    onOpenChange(false)
    onChanged()
  }

  const dalamKeranjang = draft
    ? Object.fromEntries(draft.items.filter((i) => i.product_id).map((i) => [i.product_id, Number(i.qty) || 0]))
    : {}

  return (
    <>
      <Dialog open={!!sale} onOpenChange={(v) => !saving && onOpenChange(v)}>
        <DialogContent className="max-w-2xl overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>{draft ? `Ubah ${noNota(sale?.id)}` : noNota(sale?.id)}</DialogTitle>
            <DialogDescription>
              {draft ? (
                "Ubah tanggal, barang, jumlah, atau harga lalu simpan."
              ) : (
                <>
                  {tanggal(sale?.tanggal, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  {sale?.customers?.nama ? ` · ${sale.customers.nama}` : ""}
                  {sale?.metode_bayar ? ` · ${sale.metode_bayar}` : ""}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {draft ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tanggal" htmlFor="e-tanggal">
                  <Input
                    id="e-tanggal"
                    type="date"
                    value={draft.tanggal}
                    onChange={(e) => setDraft((d) => ({ ...d, tanggal: e.target.value }))}
                    className="h-10"
                  />
                </Field>
                <Field label="Catatan" htmlFor="e-catatan">
                  <Input
                    id="e-catatan"
                    value={draft.catatan}
                    onChange={(e) => setDraft((d) => ({ ...d, catatan: e.target.value }))}
                    placeholder="Opsional"
                    className="h-10"
                  />
                </Field>
              </div>

              <div className="space-y-1">
                <ProductPicker onSelect={tambahProduk} dalamKeranjang={dalamKeranjang} />
                <button
                  type="button"
                  onClick={tambahManual}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-2 px-1 text-sm font-semibold text-primary"
                >
                  <CirclePlus className="size-[18px]" /> Tambah produk manual
                </button>
              </div>

              <div className="min-w-0 divide-y rounded-xl border">
                {draft.items.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">Belum ada barang. Cari dan tambahkan produk.</p>
                ) : (
                  draft.items.map((i) => (
                    <BarisEdit
                      key={i.key}
                      item={i}
                      editHarga={editHarga}
                      setEditHarga={setEditHarga}
                      onChange={(patch) => ubahItem(i.key, patch)}
                      onRemove={() => hapusItem(i.key)}
                    />
                  ))
                )}
                <div className="flex items-center justify-between gap-3 bg-muted/50 px-3.5 py-3 text-sm font-bold">
                  <span>Total</span>
                  <span className="tabular">{rupiah(totalDraft)}</span>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDraft(null)} disabled={saving}>
                  Batal
                </Button>
                <Button type="button" onClick={simpanUbah} disabled={saving}>
                  {saving ? <Spinner /> : null} Simpan perubahan
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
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
                          <LabelAmbil kirim={i.kirim} />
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
                {isAdmin && (
                  <Button variant="outline" disabled={!items} onClick={mulaiUbah}>
                    <Pencil /> Ubah
                  </Button>
                )}
                <Button disabled={!items?.length} onClick={kirimGambar}>
                  <MessageCircle /> WhatsApp
                </Button>
              </DialogFooter>
            </>
          )}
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
  // Periode bawaan = tanggal 1 sampai akhir bulan ini. null = ikuti bulan berjalan (otomatis ganti tiap tanggal 1).
  const [dari, setDari] = useState(null)
  const [sampai, setSampai] = useState(null)
  const [, setTik] = useState(0)
  const from = dari ?? firstOfMonth()
  const to = sampai ?? lastOfMonth()
  const bulanBerjalan = dari === null && sampai === null

  const [metode, setMetode] = useState("")
  const [q, setQ] = useState("")
  const dq = useDebounce(q.trim(), 300)
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [summary, setSummary] = useState({ total: 0, trx: 0 })
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(null)

  // Aplikasi yang dibiarkan terbuka melewati pergantian bulan: segarkan periode saat dibuka kembali
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === "visible") setTik((t) => t + 1)
    }
    document.addEventListener("visibilitychange", f)
    return () => document.removeEventListener("visibilitychange", f)
  }, [])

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

  const memuat = loading && rows.length === 0
  const kosong = !loading && rows.length === 0
  const namaBulan = new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })

  return (
    <>
      <PageHeader title="Penjualan" />

      <Card className="min-w-0 gap-0 overflow-hidden py-0">
        {/* HP: daftar ringkas, tidak pernah melebar */}
        <div className="stagger divide-y md:hidden">
          {memuat ? (
            <div className="py-10">
              <Spinner className="mx-auto" />
            </div>
          ) : kosong ? (
            <EmptyState icon={ReceiptText} title="Belum ada transaksi pada periode ini" />
          ) : (
            rows.map((s) => {
              const r = ringkas(s)
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => setDetail(s)}
                  className={`flex w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-3.5 text-left ${loading ? "opacity-60" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-baseline gap-1.5 text-sm font-semibold">
                      <span className="truncate">{r.pertama}</span>
                      {r.lain > 0 && <span className="shrink-0 text-xs font-normal text-muted-foreground">+{r.lain} lainnya</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {tanggal(s.tanggal)} · {r.jumlah} barang{s.customers?.nama ? ` · ${s.customers.nama}` : ""}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">{noNota(s.id)}</p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular">{rupiah(s.total)}</p>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              )
            })
          )}
        </div>

        {/* Layar lebar: tabel */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                <TableHead>Barang / Nota</TableHead>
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
                rows.map((s) => {
                  const r = ringkas(s)
                  return (
                    <TableRow key={s.id} className={`cursor-pointer ${loading ? "opacity-60" : ""}`} onClick={() => setDetail(s)}>
                      <TableCell className="whitespace-nowrap">{tanggal(s.tanggal)}</TableCell>
                      <TableCell className="max-w-0 w-full">
                        <p className="flex min-w-0 items-baseline gap-1.5 font-semibold">
                          <span className="truncate">{r.pertama}</span>
                          {r.lain > 0 && <span className="shrink-0 text-xs font-normal text-muted-foreground">+{r.lain} lainnya</span>}
                        </p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {noNota(s.id)}
                          {s.customers?.nama ? ` · ${s.customers.nama}` : ""}
                        </p>
                      </TableCell>
                      <TableCell>{s.metode_bayar ? <Badge variant="secondary">{s.metode_bayar}</Badge> : "-"}</TableCell>
                      <TableCell className="text-right tabular">{r.jumlah}</TableCell>
                      <TableCell className="text-right font-bold whitespace-nowrap tabular">{rupiah(s.total)}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon-sm" aria-label="Detail">
                          <Eye />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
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
            <Input type="date" value={from} onChange={(e) => setDari(e.target.value)} />
          </Field>
          <Field label="Sampai">
            <Input type="date" value={to} onChange={(e) => setSampai(e.target.value)} />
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

      {/* total: bulan berjalan (tanggal 1 sampai akhir bulan), otomatis mulai dari nol tiap tanggal 1 */}
      <div className="mt-4 border-t pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold">{bulanBerjalan ? `Total ${namaBulan}` : "Total periode"}</p>
          <p className="text-lg font-extrabold tabular">{rupiah(summary.total)}</p>
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>
            {tanggal(from)} – {tanggal(to)} · {summary.trx.toLocaleString("id-ID")} transaksi
          </span>
          {!bulanBerjalan && (
            <button
              type="button"
              onClick={() => {
                setDari(null)
                setSampai(null)
              }}
              className="cursor-pointer font-semibold text-primary"
            >
              Kembali ke bulan ini
            </button>
          )}
        </p>
      </div>

      <DetailDialog sale={detail} onOpenChange={(v) => !v && setDetail(null)} onDeleted={load} onChanged={load} />
    </>
  )
}
