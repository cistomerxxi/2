import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { CheckCircle2, Copy, MessageCircle, Minus, PackagePlus, Plus, Printer, ShoppingCart, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { notaPdf } from "@/lib/export"
import { METODE_BAYAR, errMsg, isoDate, noNota, parseAngka, rupiah } from "@/lib/utils"
import { ProductPicker } from "@/components/product-picker"
import { EmptyState, PageHeader, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input, NativeSelect, Textarea } from "@/components/ui/input"
import { Field } from "@/components/ui/label"

let keySeq = 0
const newKey = () => `k${++keySeq}`

const rpWa = (n) => `Rp.${Math.round(n).toLocaleString("id-ID")}`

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

export default function KasirPage() {
  const { profile } = useAuth()
  const searchRef = useRef(null)
  const [cart, setCart] = useState([])
  const [tanggal, setTanggal] = useState(isoDate())
  const [pelanggan, setPelanggan] = useState("")
  const [metode, setMetode] = useState("Tunai")
  const [catatan, setCatatan] = useState("")
  const [bayar, setBayar] = useState("")
  const [customers, setCustomers] = useState([])
  const [saving, setSaving] = useState(false)
  const [lastSale, setLastSale] = useState(null)

  useEffect(() => {
    supabase
      .from("customers")
      .select("nama")
      .order("nama")
      .limit(1000)
      .then(({ data }) => setCustomers(data ?? []))
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "F2") {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const total = useMemo(
    () => cart.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.harga_satuan) || 0), 0),
    [cart],
  )
  const bayarNum = parseAngka(bayar)
  const kembalian = Number.isFinite(bayarNum) ? bayarNum - total : null

  function addProduct(p) {
    setLastSale(null)
    setCart((c) => {
      const idx = c.findIndex((i) => i.product_id === p.id)
      if (idx >= 0) {
        const copy = [...c]
        copy[idx] = { ...copy[idx], qty: Number(copy[idx].qty) + 1 }
        return copy
      }
      return [
        ...c,
        {
          key: newKey(),
          product_id: p.id,
          nama_produk: p.nama,
          brand: p.brand,
          qty: 1,
          harga_satuan: Number(p.harga),
        },
      ]
    })
  }

  function addManual() {
    setLastSale(null)
    setCart((c) => [
      ...c,
      { key: newKey(), product_id: null, nama_produk: "", qty: 1, harga_satuan: 0, manual: true },
    ])
  }

  const update = (key, patch) => setCart((c) => c.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const remove = (key) => setCart((c) => c.filter((i) => i.key !== key))

  async function simpan() {
    const items = cart.map((i) => ({
      product_id: i.product_id,
      nama_produk: String(i.nama_produk || "").trim(),
      qty: Number(i.qty),
      harga_satuan: Number(i.harga_satuan),
    }))
    if (!items.length) return toast.error("Keranjang masih kosong")
    if (items.some((i) => !i.nama_produk)) return toast.error("Nama item manual wajib diisi")
    if (items.some((i) => !(i.qty > 0))) return toast.error("Qty harus lebih dari 0")
    if (items.some((i) => !(i.harga_satuan >= 0))) return toast.error("Harga tidak valid")

    setSaving(true)
    const { data: id, error } = await supabase.rpc("create_sale", {
      p_tanggal: tanggal,
      p_pelanggan: pelanggan.trim() || null,
      p_metode_bayar: metode,
      p_catatan: catatan.trim() || null,
      p_items: items,
    })
    setSaving(false)
    if (error) return toast.error(errMsg(error))

    const sale = {
      id,
      tanggal,
      pelanggan: pelanggan.trim(),
      metode_bayar: metode,
      catatan: catatan.trim(),
      kasir: profile?.nama,
      items: items.map((item, n) => ({ ...item, brand: cart[n].brand, kirim: cart[n].kirim })),
      total,
    }
    setLastSale(sale)
    toast.success(`Transaksi ${noNota(id)} tersimpan`, {
      action: { label: "Cetak nota", onClick: () => notaPdf(sale) },
    })
    if (pelanggan.trim() && !customers.some((c) => c.nama.toLowerCase() === pelanggan.trim().toLowerCase())) {
      setCustomers((c) => [...c, { nama: pelanggan.trim() }])
    }
    setCart([])
    setPelanggan("")
    setCatatan("")
    setBayar("")
    setMetode("Tunai")
  }

  return (
    <>
      <PageHeader title="Kasir" description="Cari produk lalu tekan Enter untuk menambahkan ke keranjang." />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <ProductPicker onSelect={addProduct} autoFocus inputRef={searchRef} />

          {lastSale && (
            <Card className="border-emerald-200 bg-emerald-50">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="size-6 text-emerald-600" />
                  <div>
                    <p className="font-bold text-emerald-900">{noNota(lastSale.id)} tersimpan</p>
                    <p className="text-sm text-emerald-800">Total {rupiah(lastSale.total)}</p>
                  </div>
                </div>
                <pre className="rounded-md border bg-white p-3 font-sans text-sm break-words whitespace-pre-wrap text-slate-800 select-all">
                  {teksWa(lastSale)}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <Button asChild>
                    <a href={`https://wa.me/?text=${encodeURIComponent(teksWa(lastSale))}`} target="_blank" rel="noreferrer">
                      <MessageCircle /> Kirim ke WhatsApp
                    </a>
                  </Button>
                  <Button variant="outline" onClick={() => salin(teksWa(lastSale))}>
                    <Copy /> Salin teks
                  </Button>
                  <Button variant="outline" onClick={() => notaPdf(lastSale)}>
                    <Printer /> Cetak nota PDF
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="font-bold">
                Keranjang <span className="text-muted-foreground">({cart.length})</span>
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={addManual}>
                  <PackagePlus /> Item manual
                </Button>
                {cart.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => setCart([])}>
                    <Trash2 /> Kosongkan
                  </Button>
                )}
              </div>
            </div>

            {cart.length === 0 ? (
              <EmptyState icon={ShoppingCart} title="Keranjang kosong">
                Ketik nama produk di kolom pencarian di atas. Tekan F2 kapan saja untuk kembali ke
                pencarian.
              </EmptyState>
            ) : (
              <ul className="divide-y">
                {cart.map((i) => (
                  <li key={i.key} className="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      {i.manual ? (
                        <Input
                          value={i.nama_produk}
                          onChange={(e) => update(i.key, { nama_produk: e.target.value })}
                          placeholder="Nama item manual"
                          autoFocus
                        />
                      ) : (
                        <>
                          <p className="truncate font-semibold">{i.nama_produk}</p>
                          <p className="text-xs text-muted-foreground">{i.brand || "Tanpa brand"}</p>
                        </>
                      )}
                      <div className="mt-2 flex gap-1">
                        {[false, true].map((kirim) => (
                          <Button
                            key={String(kirim)}
                            size="sm"
                            variant={!!i.kirim === kirim ? "default" : "outline"}
                            aria-pressed={!!i.kirim === kirim}
                            onClick={() => update(i.key, { kirim })}
                          >
                            {kirim ? "Dikirim" : "Dibawa"}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center rounded-md border">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => update(i.key, { qty: Math.max(1, Number(i.qty) - 1) })}
                          aria-label="Kurangi"
                        >
                          <Minus />
                        </Button>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={i.qty}
                          onChange={(e) => update(i.key, { qty: e.target.value })}
                          className="h-8 w-14 border-x bg-transparent text-center text-sm outline-none tabular"
                          aria-label="Qty"
                        />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => update(i.key, { qty: Number(i.qty) + 1 })}
                          aria-label="Tambah"
                        >
                          <Plus />
                        </Button>
                      </div>
                      <Input
                        type="number"
                        min="0"
                        value={i.harga_satuan}
                        onChange={(e) => update(i.key, { harga_satuan: e.target.value })}
                        className="h-8 w-32 text-right tabular"
                        aria-label="Harga satuan"
                      />
                      <span className="w-32 text-right font-bold tabular">
                        {rupiah((Number(i.qty) || 0) * (Number(i.harga_satuan) || 0))}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => remove(i.key)}
                        aria-label="Hapus item"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="h-fit lg:sticky lg:top-8">
          <CardContent className="space-y-3">
            <div className="rounded-lg bg-sidebar p-4 text-white">
              <p className="text-xs tracking-wide text-sidebar-foreground/80 uppercase">Total</p>
              <p className="mt-1 text-3xl font-extrabold tabular">{rupiah(total)}</p>
            </div>
            <Input
              aria-label="Pelanggan"
              list="daftar-pelanggan"
              value={pelanggan}
              onChange={(e) => setPelanggan(e.target.value)}
              placeholder="Pelanggan (umum)"
            />
            <datalist id="daftar-pelanggan">
              {customers.map((c) => (
                <option key={c.nama} value={c.nama} />
              ))}
            </datalist>
            <NativeSelect aria-label="Metode bayar" value={metode} onChange={(e) => setMetode(e.target.value)}>
              {METODE_BAYAR.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </NativeSelect>
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">
                Lainnya (tanggal, uang diterima, catatan)
              </summary>
              <div className="mt-3 space-y-3">
                <Field label="Tanggal" htmlFor="tgl">
                  <Input id="tgl" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
                </Field>
                {metode === "Tunai" && (
                  <Field label="Uang diterima" htmlFor="byr">
                    <Input
                      id="byr"
                      inputMode="numeric"
                      value={bayar}
                      onChange={(e) => setBayar(e.target.value)}
                      placeholder="0"
                      className="text-right tabular"
                    />
                    {kembalian !== null && (
                      <p className={`text-sm font-semibold ${kembalian < 0 ? "text-destructive" : "text-emerald-700"}`}>
                        {kembalian < 0 ? "Kurang" : "Kembalian"} {rupiah(Math.abs(kembalian))}
                      </p>
                    )}
                  </Field>
                )}
                <Field label="Catatan" htmlFor="ctt">
                  <Textarea id="ctt" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} />
                </Field>
              </div>
            </details>
            <Button size="lg" className="w-full" disabled={saving || cart.length === 0} onClick={simpan}>
              {saving ? <Spinner /> : <CheckCircle2 />} Simpan transaksi
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
