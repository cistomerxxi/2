const W = 766
const H = 300
const PAD = 22
const HEADER = 52
const LH = 27
const FONT_STACK = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

const font = (tebal, ukuran) => `${tebal} ${ukuran}px ${FONT_STACK}`
const angka = (n) => Math.round(n).toLocaleString("id-ID")

function pecah(ctx, teks, maks) {
  const baris = [""]
  for (const kata of teks.split(/\s+/)) {
    const akhir = baris[baris.length - 1]
    const coba = akhir ? `${akhir} ${kata}` : kata
    if (akhir && ctx.measureText(coba).width > maks) baris.push(kata)
    else baris[baris.length - 1] = coba
  }
  return baris
}

/** Potong teks yang kepanjangan dan beri … di ujungnya */
function potong(ctx, teks, maks) {
  if (ctx.measureText(teks).width <= maks) return teks
  let t = teks
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maks) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

function gambarHalaman(sale, items, no, total) {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")

  const kotak = (x, y, w, h, warna) => {
    ctx.fillStyle = warna
    ctx.fillRect(x, y, w, h)
  }
  const tulis = (teks, x, y, f, warna, rata = "left") => {
    ctx.font = f
    ctx.fillStyle = warna
    ctx.textAlign = rata
    ctx.fillText(teks, x, y)
  }

  kotak(0, 0, W, H, "#f9f8f5")
  kotak(0, 0, W, HEADER, "#012e31")
  const [th, bl, tg] = sale.tanggal.split("-")
  const hari = new Date(th, bl - 1, tg).toLocaleDateString("id-ID", { weekday: "long" })
  tulis(`${hari}, ${tg}/${bl}/${th}`, PAD, 34, font(700, 24), "#ffffff")
  if (total > 1) tulis(`${no}/${total}`, W - PAD, 33, font(400, 20), "#9fb8ba", "right")

  let atas = HEADER
  items.forEach((i, n) => {
    if (n) kotak(PAD, atas, W - PAD * 2, 1, "#dcdad3")
    let y = atas + 9 + 21
    for (const b of i.baris) {
      tulis(b, PAD, y, font(600, 22), "#10292b")
      y += LH
    }
    // riwayat tidak menyimpan status dibawa/dikirim
    const status = "kirim" in i ? ` · ${i.kirim ? "Dikirim" : "Dibawa"}` : ""
    tulis(`${Number(i.qty)} pcs${status}`, PAD, y, font(400, 20), "#667477")
    tulis(angka(i.qty * i.harga_satuan), W - PAD, y, font(700, 22), "#02444a", "right")
    atas += i.tinggi
  })

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Gagal membuat gambar"))), "image/png"))
}

/** Ukuran gambar tetap 766x300. Jika barang tidak muat, dibuat beberapa gambar. */
async function buatGambar(sale) {
  const ukur = document.createElement("canvas").getContext("2d")
  ukur.font = font(600, 22)
  const maks = W - PAD * 2

  const items = sale.items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    let baris = pecah(ukur, i.nama_produk + brand, maks)
    // nama + brand paling banyak 2 baris
    if (baris.length > 2) baris = [baris[0], baris.slice(1).join(" ")]
    baris = baris.map((b) => potong(ukur, b, maks))
    return { ...i, baris, tinggi: 9 + (baris.length + 1) * LH + 9 }
  })

  const halaman = [[]]
  let pakai = HEADER
  for (const i of items) {
    const sekarang = halaman[halaman.length - 1]
    if (sekarang.length && pakai + i.tinggi > H - 6) {
      halaman.push([])
      pakai = HEADER
    }
    halaman[halaman.length - 1].push(i)
    pakai += i.tinggi
  }

  return Promise.all(halaman.map((its, n) => gambarHalaman(sale, its, n + 1, halaman.length)))
}

/** Bagikan nota sebagai gambar; jika browser tidak mendukung, unduh. Mengembalikan true bila diunduh. */
export async function bagikanNota(sale) {
  const blobs = await buatGambar(sale)
  const files = blobs.map(
    (b, n) => new File([b], blobs.length > 1 ? `nota-${sale.tanggal}-${n + 1}.png` : `nota-${sale.tanggal}.png`, { type: "image/png" }),
  )
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files })
      return false
    } catch (e) {
      if (e.name === "AbortError") return false
    }
  }
  for (const file of files) {
    const url = URL.createObjectURL(file)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    if (files.length > 1) await new Promise((r) => setTimeout(r, 300))
  }
  return true
}
