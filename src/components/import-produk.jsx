import { useEffect, useState } from "react"
import { toast } from "sonner"
import { FileSpreadsheet, FileUp } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { exportExcel, readExcel } from "@/lib/export"
import { errMsg, parseAngka, rupiah } from "@/lib/utils"
import { ConfirmDialog, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

// kolom mengikuti ekspor Odoo: Name, Sales Price (kolom lain, mis. Forecasted Quantity, diabaikan)
const ALIAS = {
  nama: ["name", "nama", "nama produk", "nama_produk", "produk", "nama barang"],
  harga: ["sales price", "harga", "harga jual", "price", "harga_jual"],
}
const pickCol = (row, key) => {
  for (const a of ALIAS[key]) if (row[a] !== undefined) return row[a]
  return undefined
}
const kunciNama = (nama) => String(nama).trim().toLowerCase()

export function ImportDialog({ open, onOpenChange, onDone }) {
  const [parsed, setParsed] = useState(null)
  const [membaca, setMembaca] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [konfirmasi, setKonfirmasi] = useState(false)

  useEffect(() => {
    if (!open) {
      setParsed(null)
      setProgress(0)
      setKonfirmasi(false)
    }
  }, [open])

  async function onFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setMembaca(true)
    setParsed(null)
    try {
      const { rows } = await readExcel(file)
      const errors = []
      const unik = new Map() // baris terakhir menang bila ada nama ganda
      for (const r of rows) {
        const nama = String(pickCol(r, "nama") ?? "").trim()
        const harga = parseAngka(pickCol(r, "harga"))
        if (!nama) errors.push(`Baris ${r.__row}: nama kosong`)
        else if (!(harga >= 0)) errors.push(`Baris ${r.__row}: harga tidak valid`)
        else unik.set(kunciNama(nama), { nama, harga })
      }

      // cocokkan dengan produk yang sudah ada berdasarkan nama; hanya yang baru atau berubah harga yang diproses
      const ada = await fetchAll(() => supabase.from("products").select("id,nama,brand,harga").order("id"))
      const peta = new Map()
      for (const p of ada) {
        const k = kunciNama(p.nama)
        peta.set(k, [...(peta.get(k) ?? []), { brand: p.brand ?? "", harga: Number(p.harga) }])
      }
      const baru = []
      const berubah = []
      let sama = 0
      for (const [k, r] of unik) {
        const cocok = peta.get(k)
        if (!cocok) baru.push({ nama: r.nama, brand: "", harga: r.harga })
        else {
          const beda = cocok.filter((m) => m.harga !== Number(r.harga))
          if (!beda.length) sama++
          else beda.forEach((m) => berubah.push({ nama: r.nama, brand: m.brand, harga: r.harga, lama: m.harga }))
        }
      }
      setParsed({ name: file.name, errors, baru, berubah, sama })
    } catch (err) {
      toast.error(`Gagal membaca file: ${errMsg(err)}`)
    } finally {
      setMembaca(false)
    }
  }

  async function run() {
    const CHUNK = 500
    const kirim = [...parsed.baru, ...parsed.berubah.map(({ nama, brand, harga }) => ({ nama, brand, harga }))]
    let baru = 0
    let diperbarui = 0
    setBusy(true)
    try {
      for (let i = 0; i < kirim.length; i += CHUNK) {
        const { data, error } = await supabase.rpc("import_products", { p_rows: kirim.slice(i, i + CHUNK) })
        if (error) throw error
        baru += data?.baru ?? 0
        diperbarui += data?.diperbarui ?? 0
        setProgress(Math.min(100, Math.round(((i + CHUNK) / kirim.length) * 100)))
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
        name: "Sheet1",
        columns: [
          { header: "Name", key: "nama", width: 50 },
          { header: "Sales Price", key: "harga", width: 16, numFmt: "#,##0" },
          { header: "Forecasted Quantity", key: "qty", width: 20 },
        ],
        rows: [
          { nama: "BELLEZZA HANDLE SET HPS.127.001BZ US15+US26", harga: 160000, qty: 3 },
          { nama: "BELLEZZA HANDLE SET HPS.185.003 US15+US26", harga: 195000, qty: 7 },
        ],
      },
    ])
  }

  const proses = parsed ? parsed.baru.length + parsed.berubah.length : 0

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Impor produk dari Excel</DialogTitle>
            <DialogDescription>
              Kolom <b>Name</b> dan <b>Sales Price</b>. Produk yang sudah ada dengan harga sama dilewati, yang harganya
              berubah akan diminta konfirmasi.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Button variant="outline" onClick={template} className="w-fit">
              <FileSpreadsheet /> Unduh template
            </Button>
            <Input type="file" accept=".xlsx" onChange={onFile} disabled={busy || membaca} />
            {membaca && <Spinner className="mx-auto" />}
            {parsed && (
              <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
                <p className="font-semibold">{parsed.name}</p>
                <p>
                  <b className="text-emerald-700">{parsed.baru.length}</b> baru ·{" "}
                  <b className="text-amber-600">{parsed.berubah.length}</b> harga berubah ·{" "}
                  <b>{parsed.sama}</b> sama (dilewati)
                  {parsed.errors.length > 0 && (
                    <>
                      {" · "}
                      <b className="text-destructive">{parsed.errors.length}</b> baris bermasalah
                    </>
                  )}
                </p>
                {parsed.berubah.length > 0 && (
                  <ul className="max-h-48 divide-y overflow-y-auto rounded-md border bg-card text-xs">
                    {parsed.berubah.map((b) => (
                      <li key={`${b.nama}|${b.brand}`} className="flex items-center justify-between gap-3 px-2 py-1.5">
                        <span className="min-w-0 truncate font-medium">{b.nama}</span>
                        <span className="shrink-0 tabular">
                          {rupiah(b.lama)} → <b className={b.harga > b.lama ? "text-destructive" : "text-emerald-700"}>{rupiah(b.harga)}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {parsed.errors.length > 0 && (
                  <ul className="max-h-24 list-disc overflow-y-auto pl-5 text-xs text-muted-foreground">
                    {parsed.errors.slice(0, 30).map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                )}
                {proses === 0 && <p className="text-muted-foreground">Tidak ada produk baru atau perubahan harga.</p>}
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
            <Button onClick={() => (parsed.berubah.length ? setKonfirmasi(true) : run())} disabled={busy || proses === 0}>
              {busy ? <Spinner /> : <FileUp />} {parsed?.berubah.length ? "Lanjut" : `Impor ${proses} produk`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={konfirmasi}
        onOpenChange={setKonfirmasi}
        title={`Perbarui ${parsed?.berubah.length ?? 0} harga produk?`}
        description={`Harga ${parsed?.berubah.length ?? 0} produk akan diubah dan ${parsed?.baru.length ?? 0} produk baru ditambahkan. Harga lama tidak bisa dikembalikan otomatis.`}
        confirmText="Ya, perbarui"
        onConfirm={run}
      />
    </>
  )
}
