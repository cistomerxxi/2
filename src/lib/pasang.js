// Menangkap tawaran "pasang aplikasi" dari Chrome sedini mungkin (sebelum login).
// Chrome tidak mengizinkan pemasangan otomatis tanpa ketukan pengguna,
// jadi kita simpan tawarannya lalu tampilkan tombol "Pasang".
let tawaran = null
const pendengar = new Set()
const kabari = () => pendengar.forEach((f) => f())

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    tawaran = e
    kabari()
  })
  window.addEventListener("appinstalled", () => {
    tawaran = null
    kabari()
  })
}

export const bisaPasang = () => !!tawaran

export function ikutiPasang(f) {
  pendengar.add(f)
  return () => {
    pendengar.delete(f)
  }
}

export async function pasangAplikasi() {
  if (!tawaran) return
  const t = tawaran
  tawaran = null
  kabari()
  t.prompt()
  await t.userChoice.catch(() => {})
}
