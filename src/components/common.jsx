import { useState } from "react"
import { ChevronLeft, ChevronRight, CircleAlert, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-muted", className)} />
}

// lebar tiap kolom dibuat bervariasi agar terlihat seperti daftar sungguhan
const LEBAR_NAMA = ["w-3/5", "w-2/5", "w-4/5", "w-1/2", "w-3/5", "w-2/3"]

export function DaftarSkeleton({ baris = 6 }) {
  return (
    <div role="status" aria-label="Memuat" className="w-full space-y-4 py-1 text-left">
      {Array.from({ length: baris }, (_, n) => (
        <div key={n} className="flex items-center gap-3">
          <Skeleton className="h-4 w-12 shrink-0" />
          <Skeleton className={cn("h-4 flex-1", LEBAR_NAMA[n % LEBAR_NAMA.length])} />
          <Skeleton className="h-4 w-16 shrink-0" />
        </div>
      ))}
    </div>
  )
}

// Dipakai sebagai penanda "memuat". Di tengah tabel atau dialog (kelas mx-auto) yang tampil
// adalah kerangka daftar; selain itu tetap berupa putaran kecil, mis. di dalam tombol.
export function Spinner({ className }) {
  if (className?.includes("mx-auto")) return <DaftarSkeleton />
  return <Loader2 className={cn("size-4 animate-spin", className)} />
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {Icon && (
        <div className="mb-1 rounded-full bg-muted p-3 text-muted-foreground">
          <Icon className="size-6" />
        </div>
      )}
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}

/** Gagal memuat data: bukan "kosong", dengan alasan dan jalan keluar (Muat ulang) */
export function GagalMuat({ judul = "Gagal memuat data", pesan, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="mb-1 rounded-full bg-destructive/10 p-3 text-destructive">
        <CircleAlert className="size-6" />
      </div>
      <p className="font-semibold">{judul}</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {pesan || "Periksa koneksi internet Anda lalu coba lagi."} Data Anda tidak hilang.
      </p>
      {onRetry && (
        <Button variant="outline" className="mt-2" onClick={onRetry}>
          <RefreshCw /> Muat ulang
        </Button>
      )}
    </div>
  )
}

export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null
  return (
    <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm">
      <span className="text-muted-foreground tabular">
        {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} dari{" "}
        {total.toLocaleString("id-ID")}
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon-sm"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
          aria-label="Sebelumnya"
        >
          <ChevronLeft />
        </Button>
        <span className="px-2 tabular">
          {page + 1} / {pages}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          disabled={page + 1 >= pages}
          onClick={() => onPage(page + 1)}
          aria-label="Berikutnya"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "Ya, lanjutkan",
  cancelText = "Batal",
  destructive = false,
  onConfirm,
}) {
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    try {
      const ok = await onConfirm()
      if (ok !== false) onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md" showClose={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {cancelText}
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={run} disabled={busy}>
            {busy && <Spinner />}
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
