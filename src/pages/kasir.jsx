import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { CalendarDays, CheckCircle2, ChevronDown, CirclePlus, MessageCircle, Plus, ShoppingBasket } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { bagikanNota } from "@/lib/nota-gambar"
import { errMsg, isoDate, noNota, rupiah } from "@/lib/utils"
import { ProductPicker } from "@/components/product-picker"
import { BarisBarang, hargaKosong } from "@/components/baris-barang"
import { ConfirmDialog, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const SIMPANAN = "keranjang"
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
// Di HP, jangan buka keyboard otomatis saat halaman dimuat (menutupi layar dan menu bawah)
const LAYAR_SENTUH = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches
const newKey = () => `k${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

function labelTanggal(iso) {
  if (!iso) return "Pilih tanggal"
  const [y, m, d] = iso.split("-").map(Number)
  return `${d} ${BULAN[m - 1]} ${y}`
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
  const [tanggal, setTanggal] = useState(isoDate())
  const [catatan, setCatatan] = useState("")
  const [bukaCatatan, setBukaCatatan] = useState(false)
  const [saving, setSaving] = useState(false)
  const [lastSale, setLastSale] = useState(null)
  const [tanyaNol, setTanyaNol] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(SIMPANAN, JSON.stringify(cart))
    } catch {
      // penyimpanan browser tidak tersedia; keranjang tetap jalan di memori
    }
  }, [cart])

  const total = useMemo(() => cart.reduce((s, i) => s + Number(i.qty) * Number(i.harga_satuan), 0), [cart])
  const jumlah = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0)
  const itemNol = cart.filter(hargaKosong)
  const dalamKeranjang = useMemo(
    () => Object.fromEntries(cart.filter((i) => i.product_id).map((i) => [i.product_id, Number(i.qty) || 0])),
    [cart],
  )

  /** Tombol +: gulir ke kolom cari di atas lalu langsung aktifkan untuk mengetik */
  function keCari() {
    const el = searchRef.current
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    el.focus({ preventScroll: true })
  }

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

  /** paksa = true: lanjut menyimpan walau ada barang berharga Rp 0 (sudah dikonfirmasi) */
  async function simpan(paksa = false) {
    const items = cart.map((i) => ({
      product_id: i.product_id,
      nama_produk: i.nama_produk.trim(),
      qty: Number(i.qty),
      harga_satuan: Number(i.harga_satuan) || 0,
      kirim: !!i.kirim,
    }))
    if (!tanggal) return toast.error("Tanggal wajib diisi")
    if (items.some((i) => !i.nama_produk)) return toast.error("Nama item manual wajib diisi")
    if (items.some((i) => !(i.qty > 0))) return toast.error("Qty harus lebih dari 0")
    if (!paksa && itemNol.length > 0) {
      setTanyaNol(true)
      return
    }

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
    <div className="mx-auto w-full max-w-xl min-w-0 space-y-3">
      {/* 1. judul + tanggal */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Catat Penjualan</h1>
        <label className="relative flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border bg-card pr-3 pl-3.5 text-sm font-semibold">
          <CalendarDays className="size-4 text-primary" />
          {labelTanggal(tanggal)}
          <ChevronDown className="size-4 text-muted-foreground" />
          <input
            type="date"
            aria-label="Tanggal nota"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>

      {/* 2. cari produk (aksi utama) */}
      <ProductPicker onSelect={addProduct} autoFocus={!LAYAR_SENTUH} inputRef={searchRef} dalamKeranjang={dalamKeranjang} />

      <div className="flex items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={addManual}
          className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold text-primary"
        >
          <CirclePlus className="size-[18px]" /> Tambah produk manual
        </button>
        <span className="text-xs text-muted-foreground">Opsional</span>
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

      {/* 3. keranjang: daftar barang + total + simpan dalam satu kartu */}
      <Card className="gap-0 py-0">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-base font-bold">Keranjang</h2>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{cart.length} produk</span>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-col items-center border-t px-6 pt-5 pb-6 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
              <ShoppingBasket className="size-6" />
            </div>
            <p className="mt-3 font-bold">Belum ada produk</p>
            <button
              type="button"
              onClick={keCari}
              aria-label="Cari dan tambah produk"
              className="mt-4 grid size-16 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform active:scale-95"
            >
              <Plus className="size-8" strokeWidth={2.5} />
            </button>
          </div>
        ) : (
          <div className="stagger divide-y border-t">
            {cart.map((i) => (
              <BarisBarang
                key={i.key}
                item={i}
                onChange={(patch) => update(i.key, patch)}
                onRemove={() => setCart((c) => c.filter((x) => x.key !== i.key))}
              />
            ))}
          </div>
        )}

        {cart.length > 0 && (
          <div className="border-t px-3 py-1.5">
            {bukaCatatan ? (
              <Input autoFocus placeholder="Catatan" value={catatan} onChange={(e) => setCatatan(e.target.value)} className="my-1 h-9 text-sm" />
            ) : (
              <button
                type="button"
                onClick={() => setBukaCatatan(true)}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 px-1 text-xs font-semibold text-primary"
              >
                <Plus className="size-3.5" /> Tambah catatan
              </button>
            )}
          </div>
        )}

        {/* total + simpan: menempel di atas menu bawah saat keranjang panjang */}
        <div className="sticky bottom-[calc(var(--offset-nav)+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 rounded-b-xl border-t bg-card px-4 py-3 shadow-[0_-8px_14px_-10px_rgba(0,0,0,0.18)] desk:bottom-0">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted-foreground">
              Total penjualan{cart.length > 0 ? ` · ${jumlah} barang` : ""}
            </p>
            <p className="truncate text-xl font-extrabold tabular">{rupiah(total)}</p>
          </div>
          <Button
            size="lg"
            className="h-12 shrink-0 rounded-xl px-5 disabled:bg-accent disabled:text-muted-foreground disabled:opacity-100"
            disabled={saving || cart.length === 0}
            onClick={() => simpan(false)}
          >
            {saving ? <Spinner /> : <CheckCircle2 />} Simpan Penjualan
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={tanyaNol}
        onOpenChange={setTanyaNol}
        title="Ada barang berharga Rp 0"
        description={`${itemNol.length} barang belum berharga: ${itemNol
          .slice(0, 3)
          .map((i) => i.nama_produk || "(tanpa nama)")
          .join(", ")}${itemNol.length > 3 ? ", …" : ""}. Tetap simpan?`}
        confirmText="Tetap simpan"
        cancelText="Periksa lagi"
        onConfirm={() => simpan(true)}
      />
    </div>
  )
}
