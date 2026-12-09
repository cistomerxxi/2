import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { CheckCircle2, Copy, MessageCircle, Minus, Plus, Printer, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { notaPdf } from "@/lib/export"
import { bagikanNota } from "@/lib/nota-gambar"
import { errMsg, isoDate, noNota, rupiah } from "@/lib/utils"
import { ProductPicker } from "@/components/product-picker"
import { PageHeader, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const SIMPANAN = "keranjang"
const newKey = () => `k${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const ribuan = (n) => (n === "" ? "" : Number(n).toLocaleString("id-ID"))
const digit = (s) => s.replace(/\D/g, "")
const rpWa = (n) => `Rp.${Math.round(n).toLocaleString("id-ID")}`

function bacaKeranjang() {
  try {
    const data = JSON.parse(localStorage.getItem(SIMPANAN))
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function teksWa(sale) {
  const baris = sale.items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    return `• *${i.nama_produk}${brand}* # [${i.qty}pcs] _${rpWa(i.qty * i.harga_satuan)}_ - ${i.kirim ? "Dikirim" : "Dibawa"}`
  })
  return [...baris, `Total: *${rpWa(sale.total)}*`].join("\n")
}

async function salin(teks) {
  try {
    await navigator.clipboard.writeText(teks)
    toast.success("Teks disalin")
  } catch {
    toast.error("Gagal menyalin, salin manual dari pratinjau")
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
  const [bayar, setBayar] = useState("")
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
    }))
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
      items: items.map((item, n) => ({ ...item, brand: cart[n].brand, kirim: cart[n].kirim })),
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
    setBayar("")
  }

  return (
    <div className="mx-auto w-full max-w-xl min-w-0 space-y-3">
      <PageHeader title="Catat Penjualan" />
      <ProductPicker onSelect={addProduct} autoFocus inputRef={searchRef} />
      <Button variant="link" size="sm" className="px-0" onClick={addManual}>
        <Plus /> Item di luar daftar
      </Button>

      {lastSale && (
        <Card className="space-y-3 p-3">
          <p className="flex items-center gap-2 font-bold text-emerald-700">
            <CheckCircle2 className="size-5" /> {noNota(lastSale.id)} tersimpan
          </p>
          <pre className="rounded-md bg-muted p-3 font-sans text-sm break-words whitespace-pre-wrap select-all">
            {teksWa(lastSale)}
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => kirimGambar(lastSale)}>
              <MessageCircle /> WhatsApp
            </Button>
            <Button variant="outline" onClick={() => salin(teksWa(lastSale))}>
              <Copy /> Salin
            </Button>
            <Button variant="outline" onClick={() => notaPdf(lastSale)}>
              <Printer /> Nota
            </Button>
          </div>
        </Card>
      )}

      {cart.length > 0 && (
        <Card className="gap-0 divide-y py-0">
          {cart.map((i) => (
            <div key={i.key} className="space-y-2 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  {i.manual ? (
                    <Input value={i.nama_produk} onChange={(e) => update(i.key, { nama_produk: e.target.value })} placeholder="Nama item" className="h-8" />
                  ) : (
                    <p className="truncate text-sm font-semibold">
                      {i.nama_produk} <span className="font-normal text-muted-foreground">{i.brand}</span>
                    </p>
                  )}
                </div>
                <button aria-label="Hapus item" className="text-muted-foreground" onClick={() => setCart((c) => c.filter((x) => x.key !== i.key))}>
                  <X className="size-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center rounded-md border">
                  <button aria-label="Kurangi" className="grid h-8 w-7 place-items-center" onClick={() => update(i.key, { qty: Math.max(1, Number(i.qty) - 1) })}>
                    <Minus className="size-3.5" />
                  </button>
                  <input
                    inputMode="numeric"
                    aria-label="Qty"
                    value={i.qty}
                    onChange={(e) => update(i.key, { qty: digit(e.target.value) })}
                    className="w-6 bg-transparent text-center text-sm outline-none"
                  />
                  <button aria-label="Tambah" className="grid h-8 w-7 place-items-center" onClick={() => update(i.key, { qty: Number(i.qty) + 1 })}>
                    <Plus className="size-3.5" />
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
                  className="h-8 w-[5.5rem] border-b border-dashed bg-transparent text-center text-sm font-bold outline-none tabular focus:border-primary"
                />
                <div role="radiogroup" aria-label="Pengambilan barang" className="relative ml-auto grid grid-cols-2 rounded-full bg-muted p-0.5">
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
                      className={`relative h-7 px-2 text-xs font-semibold ${!!i.kirim === kirim ? "text-primary-foreground" : "text-muted-foreground"}`}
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

      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-muted-foreground">Lainnya (tanggal, uang diterima, catatan)</summary>
        <div className="mt-2 space-y-2">
          <Input type="date" aria-label="Tanggal" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          <Input inputMode="numeric" placeholder="Uang diterima" value={ribuan(bayar)} onChange={(e) => setBayar(digit(e.target.value))} />
          {bayar !== "" && (
            <p className="font-semibold">
              {bayar - total < 0 ? "Kurang" : "Kembalian"} {rupiah(Math.abs(bayar - total))}
            </p>
          )}
          <Input placeholder="Catatan" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
        </div>
      </details>

      <div className="flex items-center justify-between border-t pt-3">
        <p className="text-sm text-muted-foreground">
          Total <span className="ml-1 text-lg font-extrabold text-foreground tabular">{rupiah(total)}</span>
        </p>
        <Button disabled={saving || cart.length === 0} onClick={simpan}>
          {saving ? <Spinner /> : <CheckCircle2 />} Simpan
        </Button>
      </div>
    </div>
  )
}
