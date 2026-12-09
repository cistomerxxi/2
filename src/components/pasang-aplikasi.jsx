import { useEffect, useState } from "react"
import { Download, X } from "lucide-react"
import { bisaPasang, ikutiPasang, pasangAplikasi } from "@/lib/pasang"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const TUTUP = "pasang-ditutup"

/** Kartu kecil "Pasang aplikasi"; hanya muncul jika Chrome menawarkan pemasangan. */
export function PasangAplikasi({ className }) {
  const [bisa, setBisa] = useState(bisaPasang)
  const [tutup, setTutup] = useState(() => {
    try {
      return localStorage.getItem(TUTUP) === "1"
    } catch {
      return false
    }
  })

  useEffect(() => {
    setBisa(bisaPasang())
    return ikutiPasang(() => setBisa(bisaPasang()))
  }, [])

  if (!bisa || tutup) return null

  function sembunyikan() {
    try {
      localStorage.setItem(TUTUP, "1")
    } catch {
      // abaikan
    }
    setTutup(true)
  }

  return (
    <div className={cn("flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm", className)}>
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Download className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-tight font-bold">Pasang aplikasi</p>
        <p className="text-xs text-muted-foreground">Buka lebih cepat, layar penuh.</p>
      </div>
      <Button size="sm" className="h-9 rounded-xl px-4" onClick={pasangAplikasi}>
        Pasang
      </Button>
      <button
        type="button"
        aria-label="Tutup"
        onClick={sembunyikan}
        className="-mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
