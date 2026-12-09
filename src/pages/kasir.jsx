import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { CalendarDays, CheckCircle2, MessageCircle, Minus, Plus, ShoppingCart, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { bagikanNota } from "@/lib/nota-gambar"
import { errMsg, isoDate, noNota, rupiah } from "@/lib/utils"
import { ProductPicker } from "@/components/product-picker"
import { EmptyState, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const SIMPANAN = "keranjang"
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
// Di HP, jangan buka keyboard otomatis saat halaman dimuat (menutupi layar dan menu bawah)
const LAYAR_SENTUH = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches
const newKey = () => `k${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const ribuan = (n) => (n === "" ? "" : Number(n).toLocaleString("id-ID"))
const digit = (s) => s.replace(/\D/g, "")

function labelTanggal(iso) {
  if (!iso) return "Pilih tanggal"
  const [y, m, d] = iso.split("-").map(Number)
  const teks = `${d} ${BULAN[m - 1]}`
  return iso === isoDate() ? `Hari ini, ${teks}` : `${teks} ${y}`
}

function bacaKeranjang() {
  try {
    const data = JSON.parse(localStorage.getItem(SIMPANAN))
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

async function kirimGambar(sale) {
  try {
    if (await bagikanNota(sale)) toast.success("Gambar diunduh, lampirkan di WhatsApp")
  } catch (e) {
    toast.error(errMsg(e))
  }
}

export default function CatatPenjualanPage() {
  const { profile } = useAuth()
  const searchRef = useRef(null)
  const [cart, setCart] = useState(bacaKeranjang)
  const [editHarga, setEditHarga] = useState(null)
  const [tanggal, setTanggal] = useState(isoDate())
  const [catatan, setCatatan] = useState("")
  const [bukaCatatan, setBukaCatatan] = useState(false)
  const [saving, setSaving] = useState(false)
  const [lastSale, setLastSale] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(SIMPANAN, JSON.stringify(cart))
    } catch {
      // penyimpanan browser tidak tersedia; keranjang tetap jalan di memori
    }
  }, [cart])

  const total = useMemo(() => cart.reduce((s, i) => s + Number(i.qty) * Number(i.harga_satuan), 0), [cart])
  const jumlah = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0)

  function addProduct(p) {
    setLastSale(null)
    setCart((c) =>
      c.some((i) => i.product_id === p.id)
        ? c.map((i) => (i.product_id === p.id ? { ...i, qty: Number(i.qty) + 1 } : i))
        : [...c, { key: newKey(), product_id: p.id, nama_produk: p.nama, brand: p.brand, qty: 1, harga_satuan: Number(p.harga) }],
    )
  }

  function addManual() {
    setLastSale(null)
    setCart((c) => [...c, { key: newKey(), product_id: null, nama_produk: "", qty: 1, harga_satuan: "", manual: true }])
  }

  const update = (key, patch) => setCart((c) => c.map((i) => (i.key === key ? { ...i, ...patch } : i)))

  async function simpan() {
    const items = cart.map((i) => ({
      product_id: i.product_id,
      nama_produk: i.nama_produk.trim(),
      qty: Number(i.qty),
      harga_satuan: Number(i.harga_satuan),
      kirim: !!i.kirim,
    }))
    if (!tanggal) return toast.error("Tanggal wajib diisi")
    if (items.some((i) => !i.nama_produk)) return toast.error("Nama item manual wajib diisi")
    if (items.some((i) => !(i.qty > 0))) return toast.error("Qty harus lebih dari 0")

    setSaving(true)
    const { data: id, error } = await supabase.rpc("create_sale", {
      p_tanggal: tanggal,
      p_pelanggan: null,
      p_metode_bayar: "Tunai",
      p_catatan: catatan.trim() || null,
      p_items: items,
    })
    setSaving(false)
    if (error) return toast.error(errMsg(error))

    setLastSale({
      id,
      tanggal,
      metode_bayar: "Tunai",
      catatan: catatan.trim(),
      kasir: profile?.nama,
      items: items.map((item, n) => ({ ...item, brand: cart[n].brand })),
      total,
    })
    toast.success(`Transaksi ${noNota(id)} tersimpan`)
    // hapus langsung, agar tidak muncul lagi walau halaman sudah ditinggalkan saat menyimpan
    try {
      localStorage.removeItem(SIMPANAN)
    } catch {
      // abaikan
    }
    setCart([])
    setCatatan("")
    setBukaCatatan(false)
  }

  return (
    <div className="mx-auto w-full max-w-xl min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold tracking-tight">Catat Penjualan</h1>
        <label className="relative flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm font-semibold">
          <CalendarDays className="size-4 text-muted-foreground" />
          {labelTanggal(tanggal)}
          <input
            type="date"
            aria-label="Tanggal nota"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>

      <div className="space-y-1">
        <ProductPicker onSelect={addProduct} autoFocus={!LAYAR_SENTUH} inputRef={searchRef} />
        <button
          type="button"
          onClick={addManual}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 px-1 text-sm font-semibold text-primary"
        >
          <Plus className="size-4" /> Barang tidak ditemukan? Tambahkan manual
        </button>
      </div>

      {lastSale && (
        <Card className="gap-3 border-emerald-200 bg-emerald-50 p-4">
          <p className="flex items-center gap-2 font-bold text-emerald-800">
            <CheckCircle2 className="size-5" /> {noNota(lastSale.id)} tersimpan
          </p>
          <Button size="lg" className="w-full bg-emerald-600 text-white hover:bg-emerald-600/90" onClick={() => kirimGambar(lastSale)}>
            <MessageCircle /> Kirim lewat WhatsApp
          </Button>
        </Card>
      )}

      {cart.length === 0 && !lastSale && (
        <EmptyState icon={ShoppingCart} title="Keranjang masih kosong">
          Cari produk di atas untuk mulai mencatat penjualan.
        </EmptyState>
      )}

      {cart.length > 0 && (
        <Card className="gap-0 divide-y overflow-hidden py-0">
          {cart.map((i) => (
            <div key={i.key} className="space-y-2.5 px-3 py-3">
              {/* baris 1: nama + brand (maksimal 2 baris teks) */}
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  {i.manual ? (
                    <Input
                      value={i.nama_produk}
                      onChange={(e) => update(i.key, { nama_produk: e.target.value })}
                      placeholder="Nama item"
                      className="h-10 text-base"
                    />
                  ) : (
                    <p className="line-clamp-2 text-sm leading-snug font-semibold">
                      {i.nama_produk} <span className="font-normal text-muted-foreground">{i.brand}</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Hapus item"
                  className="-mt-1 -mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  onClick={() => setCart((c) => c.filter((x) => x.key !== i.key))}
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* baris 2: jumlah, harga, dibawa/dikirim */}
              <div className="flex items-center gap-2">
                <div className="flex h-10 shrink-0 items-center rounded-xl border bg-background">
                  <button
                    type="button"
                    aria-label="Kurangi"
                    className="grid h-10 w-8 cursor-pointer place-items-center"
                    onClick={() => update(i.key, { qty: Math.max(1, Number(i.qty) - 1) })}
                  >
                    <Minus className="size-4" />
                  </button>
                  <input
                    inputMode="numeric"
                    aria-label="Qty"
                    value={i.qty}
                    onChange={(e) => update(i.key, { qty: digit(e.target.value) })}
                    className="w-7 bg-transparent text-center text-base font-semibold outline-none tabular"
                  />
                  <button
                    type="button"
                    aria-label="Tambah"
                    className="grid h-10 w-8 cursor-pointer place-items-center"
                    onClick={() => update(i.key, { qty: Number(i.qty) + 1 })}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
                {/* satu harga: tampil total barang, saat diketuk mengubah harga satuan */}
                <input
                  inputMode="numeric"
                  aria-label="Harga"
                  placeholder="Harga"
                  value={ribuan(editHarga === i.key || i.harga_satuan === "" ? i.harga_satuan : Number(i.qty) * Number(i.harga_satuan))}
                  onFocus={() => setEditHarga(i.key)}
                  onBlur={() => setEditHarga(null)}
                  onChange={(e) => update(i.key, { harga_satuan: digit(e.target.value) })}
                  className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-2 text-right text-sm font-bold outline-none tabular focus:border-ring focus:ring-[3px] focus:ring-ring/30"
                />
                <div role="radiogroup" aria-label="Pengambilan barang" className="relative grid shrink-0 grid-cols-2 rounded-full bg-muted p-0.5">
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-primary transition-transform ${i.kirim ? "translate-x-full" : ""}`}
                  />
                  {[false, true].map((kirim) => (
                    <button
                      key={String(kirim)}
                      type="button"
                      role="radio"
                      aria-checked={!!i.kirim === kirim}
                      onClick={() => update(i.key, { kirim })}
                      className={`relative h-9 cursor-pointer px-2 text-xs font-semibold transition-colors ${!!i.kirim === kirim ? "text-primary-foreground" : "text-muted-foreground"}`}
                    >
                      {kirim ? "Dikirim" : "Dibawa"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}

      {cart.length > 0 &&
        (bukaCatatan ? (
          <Input autoFocus placeholder="Catatan" value={catatan} onChange={(e) => setCatatan(e.target.value)} className="h-11 text-base" />
        ) : (
          <button
            type="button"
            onClick={() => setBukaCatatan(true)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 px-1 text-sm font-semibold text-primary"
          >
            <Plus className="size-4" /> Tambah catatan
          </button>
        ))}

      {cart.length > 0 && (
        <div className="sticky bottom-[calc(var(--offset-nav)+env(safe-area-inset-bottom))] z-20 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur desk:bottom-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 pl-1">
              <p className="text-xs text-muted-foreground">Total · {jumlah} barang</p>
              <p className="truncate text-xl font-extrabold tabular">{rupiah(total)}</p>
            </div>
            <Button size="lg" className="h-12 min-w-36 rounded-xl" disabled={saving} onClick={simpan}>
              {saving ? <Spinner /> : <CheckCircle2 />} Simpan
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
