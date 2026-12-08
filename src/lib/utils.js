import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

const rpFmt = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})
const numFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })

export const rupiah = (n) => rpFmt.format(Number(n) || 0)
export const angka = (n) => numFmt.format(Number(n) || 0)

/** Format singkat untuk sumbu grafik: 1,2 jt / 850 rb */
export function rupiahSingkat(n) {
  const v = Number(n) || 0
  if (Math.abs(v) >= 1e9) return `${numFmt.format(+(v / 1e9).toFixed(1))} M`
  if (Math.abs(v) >= 1e6) return `${numFmt.format(+(v / 1e6).toFixed(1))} jt`
  if (Math.abs(v) >= 1e3) return `${numFmt.format(Math.round(v / 1e3))} rb`
  return numFmt.format(v)
}

export function toDate(d) {
  if (!d) return null
  if (typeof d === "string" && d.length === 10) return new Date(`${d}T00:00:00`)
  return new Date(d)
}

export function tanggal(d, opts = { day: "2-digit", month: "short", year: "numeric" }) {
  const dt = toDate(d)
  return dt ? dt.toLocaleDateString("id-ID", opts) : "-"
}

export function tanggalWaktu(d) {
  const dt = toDate(d)
  return dt
    ? dt.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-"
}

/** YYYY-MM-DD menurut zona waktu lokal */
export function isoDate(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

export function addDays(d, n) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function noNota(id) {
  return id ? `INV-${String(id).slice(0, 8).toUpperCase()}` : "-"
}

/** Parse angka dari teks Excel/input: "Rp 55.000", "55,000", "1.250.000,50" */
export function parseAngka(v) {
  if (v === null || v === undefined || v === "") return NaN
  if (typeof v === "number") return v
  let s = String(v).replace(/[^\d,.-]/g, "")
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".")
  else s = s.replace(/[.,](?=\d{3}(\D|$))/g, "")
  return s === "" ? NaN : Number(s)
}

export function errMsg(e) {
  if (!e) return "Terjadi kesalahan"
  if (e.code === "23505") return "Data sudah ada (duplikat nama + brand atau SKU)"
  if (e.code === "23503") return "Data masih dipakai oleh data lain sehingga tidak bisa dihapus"
  if (e.code === "42501") return "Anda tidak punya izin untuk aksi ini"
  if (e.message === "Invalid login credentials") return "Email atau kata sandi salah"
  return e.message || String(e)
}

export const METODE_BAYAR = ["Tunai", "Transfer", "QRIS", "Debit", "Kartu Kredit", "Tempo"]
