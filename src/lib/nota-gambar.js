const LEBAR = 420

const font = (tebal, ukuran) => `${tebal} ${ukuran}px Nunito, sans-serif`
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

async function buatGambar(sale) {
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(font(w, 12)))).catch(() => {})
  const canvas = document.createElement("canvas")
  let ctx = canvas.getContext("2d")
  ctx.font = font(600, 12)
  const items = sale.items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    const baris = pecah(ctx, i.nama_produk + brand, LEBAR - 28)
    return { ...i, baris, tinggi: baris.length * 15 + 25 }
  })
  const tinggi = 32 + items.reduce((s, i) => s + i.tinggi, 0) + 4

  canvas.width = LEBAR * 3
  canvas.height = tinggi * 3
  ctx = canvas.getContext("2d")
  ctx.scale(3, 3)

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

  // warna mengikuti tampilan web
  kotak(0, 0, LEBAR, tinggi, "#f9f8f5")
  kotak(0, 0, LEBAR, 32, "#012e31")
  const [th, bl, tg] = sale.tanggal.split("-")
  const hari = new Date(th, bl - 1, tg).toLocaleDateString("id-ID", { weekday: "long" })
  tulis(`${hari}, ${tg}/${bl}/${th}`, 14, 21, font(800, 12), "#fff")

  let atas = 32
  items.forEach((i, n) => {
    if (n) kotak(14, atas, LEBAR - 28, 0.5, "#dcdad3")
    let y = atas + 17
    for (const b of i.baris) {
      tulis(b, 14, y, font(600, 12), "#10292b")
      y += 15
    }
    // jumlah dibuat tebal dan jelas
    const qty = `${Number(i.qty)} pcs`
    tulis(qty, 14, y, font(800, 12), "#10292b")
    // riwayat tidak menyimpan status dibawa/dikirim
    if ("kirim" in i) {
      const x = 14 + ctx.measureText(qty).width + 6
      tulis(`· ${i.kirim ? "Dikirim" : "Dibawa"}`, x, y, font(600, 11), "#667477")
    }
    tulis(angka(i.qty * i.harga_satuan), LEBAR - 14, y, font(800, 12), "#02444a", "right")
    atas += i.tinggi
  })

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Gagal membuat gambar"))), "image/png"))
}

/** Bagikan nota sebagai gambar; jika browser tidak mendukung, unduh. Mengembalikan true bila diunduh. */
export async function bagikanNota(sale) {
  const file = new File([await buatGambar(sale)], `nota-${sale.tanggal}.png`, { type: "image/png" })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return false
    } catch (e) {
      if (e.name === "AbortError") return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement("a")
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return true
}
