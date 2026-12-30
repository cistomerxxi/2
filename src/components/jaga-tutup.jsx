import { useState } from "react"
import { ConfirmDialog } from "@/components/common"

/**
 * Penjaga isian: bila ada perubahan yang belum disimpan, tanya dulu sebelum menutup.
 * Pakai `minta()` untuk setiap cara menutup (tombol Batal, ketuk di luar, Escape),
 * dan taruh `dialog` di samping dialog utama.
 */
export function useJagaTutup(kotor, tutup) {
  const [tanya, setTanya] = useState(false)
  const minta = () => (kotor ? setTanya(true) : tutup())
  const dialog = (
    <ConfirmDialog
      open={tanya}
      onOpenChange={setTanya}
      title="Buang perubahan?"
      description="Isian yang belum disimpan akan hilang."
      confirmText="Buang perubahan"
      cancelText="Lanjut mengedit"
      destructive
      onConfirm={() => {
        tutup()
      }}
    />
  )
  return { minta, dialog }
}
