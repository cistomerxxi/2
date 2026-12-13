/** Kode versi aplikasi (7 huruf pertama commit). "dev" saat dijalankan lokal. */
export const VERSI = typeof __APP_VERSI__ !== "undefined" ? __APP_VERSI__ : "dev"

/** Hapus cache aplikasi lalu muat ulang, supaya yang tampil benar-benar versi terbaru. */
export async function segarkanAplikasi() {
  try {
    const daftar = (await navigator.serviceWorker?.getRegistrations?.()) ?? []
    await Promise.all(daftar.map((r) => r.unregister()))
    if (window.caches) {
      const kunci = await window.caches.keys()
      await Promise.all(kunci.map((k) => window.caches.delete(k)))
    }
  } finally {
    window.location.reload()
  }
}
