import { ShoppingBasket, Truck } from "lucide-react"
import { cn } from "@/lib/utils"

const PILIHAN = [
  { nilai: false, label: "Dibawa", ikon: ShoppingBasket }, // dibawa pembeli = keranjang
  { nilai: true, label: "Dikirim", ikon: Truck }, // dikirim = truk pengantaran
]

/** Pilihan Dibawa / Dikirim: hanya pilihan aktif yang menampilkan tulisan, sisanya cukup logo. */
export function PilihAmbil({ kirim, onChange, className }) {
  return (
    <div
      role="radiogroup"
      aria-label="Pengambilan barang"
      className={cn("flex shrink-0 items-center rounded-full bg-muted p-0.5", className)}
    >
      {PILIHAN.map(({ nilai, label, ikon: Ikon }) => {
        const aktif = !!kirim === nilai
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={aktif}
            aria-label={label}
            title={label}
            onClick={() => onChange(nilai)}
            className={cn(
              "flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors",
              aktif ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            <Ikon className="size-4" />
            {aktif && label}
          </button>
        )
      })}
    </div>
  )
}

/** Label kecil status pengambilan (untuk detail transaksi) */
export function LabelAmbil({ kirim }) {
  const Ikon = kirim ? Truck : ShoppingBasket
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
      <Ikon className="size-3.5" />
      {kirim ? "Dikirim" : "Dibawa"}
    </span>
  )
}
