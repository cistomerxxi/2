import { Minus, Plus, X } from "lucide-react"
import { PilihAmbil } from "@/components/pilih-ambil"
import { Input } from "@/components/ui/input"
import { rupiah } from "@/lib/utils"

const ribuan = (n) => (n === "" ? "" : Number(n).toLocaleString("id-ID"))
const digit = (s) => s.replace(/\D/g, "")

/** Harga satuan kosong atau Rp 0 */
export const hargaKosong = (i) => i.harga_satuan === "" || !(Number(i.harga_satuan) > 0)

/**
 * Satu baris barang (dipakai di halaman Catat dan saat mengubah transaksi).
 * Baris atas: nama, subtotal, hapus. Baris bawah: pcs × harga satuan, dibawa/dikirim.
 */
export function BarisBarang({ item, onChange, onRemove }) {
  const subtotal = (Number(item.qty) || 0) * (Number(item.harga_satuan) || 0)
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
        <p className="shrink-0 pt-0.5 text-xs font-bold tabular" aria-label="Subtotal">
          {rupiah(subtotal)}
        </p>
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
            aria-label="Jumlah"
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

        <span className="text-xs text-muted-foreground" aria-hidden="true">
          ×
        </span>

        {/* selalu harga SATUAN; subtotal ada di kanan atas */}
        <label
          className={`flex h-9 min-w-0 flex-1 items-center gap-1 rounded-xl border bg-background px-2 focus-within:ring-[3px] ${hargaKosong(item) ? "border-amber-400 focus-within:border-amber-500 focus-within:ring-amber-400/30" : "focus-within:border-ring focus-within:ring-ring/30"}`}
        >
          <span className="text-[11px] text-muted-foreground">Rp</span>
          <input
            inputMode="numeric"
            aria-label="Harga satuan"
            placeholder="Harga satuan"
            value={ribuan(item.harga_satuan)}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange({ harga_satuan: digit(e.target.value) })}
            className="min-w-0 flex-1 bg-transparent text-right text-xs font-bold outline-none tabular"
          />
        </label>

        <PilihAmbil kirim={item.kirim} onChange={(kirim) => onChange({ kirim })} />
      </div>

      {hargaKosong(item) && (
        <p role="status" className="text-[11px] font-medium text-amber-700">
          Harga satuan masih kosong atau Rp 0.
        </p>
      )}
    </div>
  )
}
