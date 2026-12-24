import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  Truck,
  X,
} from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { bagikanNota } from "@/lib/nota-gambar"
import { METODE_BAYAR, angka, errMsg, isoDate, noNota, rupiah, tanggal, tanggalWaktu } from "@/lib/utils"
import { ConfirmDialog, EmptyState, Spinner } from "@/components/common"
import { ProductPicker } from "@/components/product-picker"
import { LabelAmbil, PilihAmbil } from "@/components/pilih-ambil"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input, NativeSelect } from "@/components/ui/input"
import { Field } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const BATAS_AWAL = 30
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
const SELECT_SALES =
  "id,tanggal,total,metode_bayar,catatan,created_at,customers(nama),profiles!sales_created_by_fkey(nama),sale_items(nama_produk,kirim)"

const ribuan = (n) => (n === "" ? "" : Number(n).toLocaleString("id-ID"))
const digit = (s) => s.replace(/\D/g, "")
const newKey = () => `k${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

/** "Hari ini", "Kemarin", atau "Selasa, 23 Des" */
function labelHari(iso) {
  const [y, m, d] = iso.split("-").map(Number)
  const tgl = new Date(y, m - 1, d)
  const hariIni = new Date()
  hariIni.setHours(0, 0, 0, 0)
  const selisih = Math.round((hariIni - tgl) / 86400000)
  if (selisih === 0) return "Hari ini"
  if (selisih === 1) return "Kemarin"
  return `${HARI[tgl.getDay()]}, ${d} ${BULAN_PENDEK[m - 1]}`
}

/** Ringkasan isi transaksi: nama barang pertama, jumlah barang lain, jumlah barang dikirim */
function ringkas(s) {
  const items = s.sale_items ?? []
  const nama = items.map((i) => i.nama_produk).filter(Boolean)
  return {
    pertama: nama[0] || "Tanpa barang",
    lain: Math.max(0, nama.length - 1),
    jumlah: items.length,
    dikirim: items.filter((i) => i.kirim).length,
  }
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
  // offset 0 = bulan berjalan (otomatis ikut ganti tiap tanggal 1); 1 = bulan lalu, dst.
  const [offset, setOffset] = useState(0)
  // rentang khusus (opsional, dari Filter lanjutan)
  const [dari, setDari] = useState(null)
  const [sampai, setSampai] = useState(null)
  const [metode, setMetode] = useState("")
  const [q, setQ] = useState("")
  const [batas, setBatas] = useState(BATAS_AWAL)
  const [rows, setRows] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(null)
  const [, setTik] = useState(0)

  // Aplikasi yang dibiarkan terbuka melewati pergantian bulan: segarkan periode saat dibuka kembali
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === "visible") setTik((t) => t + 1)
    }
    document.addEventListener("visibilitychange", f)
    return () => document.removeEventListener("visibilitychange", f)
  }, [])

  const sekarang = new Date()
  const acuan = new Date(sekarang.getFullYear(), sekarang.getMonth() - offset, 1)
  const awalBulan = isoDate(acuan)
  const akhirBulan = isoDate(new Date(acuan.getFullYear(), acuan.getMonth() + 1, 0))
  const kustom = dari !== null || sampai !== null
  const from = dari ?? awalBulan
  const to = sampai ?? akhirBulan
  const namaBulan = acuan.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
  const hariIniIso = isoDate()

  const muat = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAll(() => {
        let query = supabase.from("sales").select(SELECT_SALES)
        if (from) query = query.gte("tanggal", from)
        if (to) query = query.lte("tanggal", to)
        if (metode) query = query.eq("metode_bayar", metode)
        return query.order("id")
      })
      data.sort(
        (a, b) => b.tanggal.localeCompare(a.tanggal) || String(b.created_at).localeCompare(String(a.created_at)),
      )
      setRows(data)
    } catch (e) {
      toast.error(errMsg(e))
      setRows((r) => r ?? [])
    } finally {
      setLoading(false)
    }
  }, [from, to, metode])

  useEffect(() => {
    muat()
  }, [muat])
  useEffect(() => setBatas(BATAS_AWAL), [from, to, metode, q])

  const semua = rows ?? []
  const totalPeriode = useMemo(() => semua.reduce((s, r) => s + Number(r.total || 0), 0), [semua])
  const hariIni = useMemo(() => semua.filter((r) => r.tanggal === hariIniIso), [semua, hariIniIso])
  const totalHariIni = hariIni.reduce((s, r) => s + Number(r.total || 0), 0)

  // pencarian: nama barang, nomor nota, atau catatan
  const kata = q.trim().toLowerCase()
  const hasil = useMemo(
    () =>
      !kata
        ? semua
        : semua.filter(
            (r) =>
              noNota(r.id).toLowerCase().includes(kata) ||
              (r.catatan ?? "").toLowerCase().includes(kata) ||
              (r.sale_items ?? []).some((i) => (i.nama_produk ?? "").toLowerCase().includes(kata)),
          ),
    [semua, kata],
  )
  const totalHasil = hasil.reduce((s, r) => s + Number(r.total || 0), 0)

  // kelompokkan per tanggal; baris yang ditampilkan dibatasi bertahap
  const kelompok = useMemo(() => {
    const peta = new Map()
    for (const r of hasil) {
      if (!peta.has(r.tanggal)) peta.set(r.tanggal, [])
      peta.get(r.tanggal).push(r)
    }
    let sisa = batas
    const keluar = []
    for (const [tgl, daftar] of peta) {
      if (sisa <= 0) break
      keluar.push({ tgl, daftar, tampil: daftar.slice(0, sisa) })
      sisa -= daftar.length
    }
    return keluar
  }, [hasil, batas])

  function geserBulan(arah) {
    setDari(null)
    setSampai(null)
    setOffset((o) => Math.max(0, o + arah))
  }

  const memuat = rows === null && loading
  const labelPeriode = kustom ? `${tanggal(from)} – ${tanggal(to)}` : namaBulan

  return (
    <>
      <div className="mx-auto w-full max-w-2xl min-w-0 space-y-3">
        {/* 1. pemilih bulan */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => geserBulan(1)}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border bg-card"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => geserBulan(-offset)}
            className="min-w-0 cursor-pointer truncate text-xl font-extrabold tracking-tight capitalize"
            aria-label="Kembali ke bulan ini"
          >
            {labelPeriode}
          </button>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            disabled={offset === 0 && !kustom}
            onClick={() => geserBulan(-1)}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border bg-card disabled:opacity-40"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        {/* 2. ringkasan */}
        <Card className="gap-0 py-0">
          <div className="px-4 py-3.5">
            <p className="text-xs text-muted-foreground">{kustom ? "Total periode" : `Total ${namaBulan}`}</p>
            <p className="text-2xl font-extrabold tabular">{rupiah(totalPeriode)}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-muted px-2.5 py-1">{semua.length.toLocaleString("id-ID")} transaksi</span>
              {hariIni.length > 0 && (
                <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">
                  Hari ini {rupiah(totalHariIni)} · {hariIni.length}
                </span>
              )}
            </div>
          </div>
        </Card>

        {/* 3. cari */}
        <div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama barang atau nomor nota…"
              enterKeyHint="search"
              autoComplete="off"
              className="h-11 w-full rounded-2xl border border-input bg-card pr-10 pl-10 text-base shadow-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
            />
            {q && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setQ("")}
                className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          {kata && (
            <p className="mt-1.5 px-1 text-xs text-muted-foreground">
              Hasil pencarian: {hasil.length.toLocaleString("id-ID")} transaksi ·{" "}
              <span className="font-semibold text-foreground">{rupiah(totalHasil)}</span>
            </p>
          )}
        </div>

        {/* 4. daftar per tanggal */}
        {memuat ? (
          <div className="py-12">
            <Spinner className="mx-auto" />
          </div>
        ) : hasil.length === 0 ? (
          <Card className="py-4">
            <EmptyState
              icon={ReceiptText}
              title={kata ? "Tidak ada transaksi yang cocok" : "Belum ada transaksi pada periode ini"}
            />
          </Card>
        ) : (
          <div className={loading ? "opacity-60" : ""}>
            {kelompok.map(({ tgl, daftar, tampil }) => {
              const sub = daftar.reduce((s, r) => s + Number(r.total || 0), 0)
              return (
                <section key={tgl}>
                  <div className="flex items-baseline justify-between gap-3 px-1 pt-3 pb-1.5">
                    <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{labelHari(tgl)}</h2>
                    <p className="text-xs text-muted-foreground tabular">
                      {daftar.length} transaksi · <span className="font-semibold text-foreground">{rupiah(sub)}</span>
                    </p>
                  </div>
                  <Card className="min-w-0 gap-0 overflow-hidden py-0">
                    <div className="stagger divide-y">
                      {tampil.map((s) => {
                        const r = ringkas(s)
                        return (
                          <button
                            type="button"
                            key={s.id}
                            onClick={() => setDetail(s)}
                            className="flex w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-2.5 text-left"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 text-sm leading-snug font-semibold">
                                {r.pertama}
                                {r.lain > 0 && (
                                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">+{r.lain} lainnya</span>
                                )}
                              </p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                <span>{r.jumlah} barang</span>
                                {r.dikirim > 0 && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                                    <Truck className="size-3.5" />
                                    {r.dikirim} dikirim
                                  </span>
                                )}
                                <span className="font-mono text-[11px]">{noNota(s.id)}</span>
                              </p>
                            </div>
                            <p className="shrink-0 text-sm font-bold tabular">{rupiah(s.total)}</p>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                          </button>
                        )
                      })}
                    </div>
                  </Card>
                </section>
              )
            })}

            {hasil.length > batas && (
              <Button variant="outline" className="mt-4 w-full rounded-xl" onClick={() => setBatas((b) => b + BATAS_AWAL)}>
                Tampilkan lebih banyak ({(hasil.length - batas).toLocaleString("id-ID")} lagi)
              </Button>
            )}
          </div>
        )}

        {/* 5. filter lanjutan */}
        <details className="pt-2 text-sm">
          <summary className="cursor-pointer font-semibold text-muted-foreground">Filter lanjutan</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Dari tanggal">
              <Input type="date" value={from} onChange={(e) => setDari(e.target.value)} />
            </Field>
            <Field label="Sampai tanggal">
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
          </div>
          {kustom && (
            <button
              type="button"
              onClick={() => {
                setDari(null)
                setSampai(null)
              }}
              className="mt-3 cursor-pointer text-xs font-semibold text-primary"
            >
              Kembali ke periode bulan
            </button>
          )}
        </details>
      </div>

      <DetailDialog sale={detail} onOpenChange={(v) => !v && setDetail(null)} onDeleted={muat} onChanged={muat} />
    </>
  )
}
