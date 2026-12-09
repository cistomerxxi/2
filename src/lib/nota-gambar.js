const LEBAR = 320
const TEPI = 16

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
  await Promise.all([400, 700, 800].map((w) => document.fonts.load(font(w, 13)))).catch(() => {})
  const canvas = document.createElement("canvas")
  let ctx = canvas.getContext("2d")
  ctx.font = font(700, 13)
  const items = sale.items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    return { ...i, baris: pecah(ctx, i.nama_produk + brand, LEBAR - TEPI * 2) }
  })
  const tinggi = 94 + items.reduce((s, i) => s + i.baris.length * 17 + 23, 0)

  canvas.width = LEBAR * 3
  canvas.height = tinggi * 3
  ctx = canvas.getContext("2d")
  ctx.scale(3, 3)
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, LEBAR, tinggi)

  const tulis = (teks, x, y, f, warna = "#10292b", rata = "left") => {
    ctx.font = f
    ctx.fillStyle = warna
    ctx.textAlign = rata
    ctx.fillText(teks, x, y)
  }
  const garis = (y) => {
    ctx.strokeStyle = "#c9c9c4"
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(TEPI, y)
    ctx.lineTo(LEBAR - TEPI, y)
    ctx.stroke()
  }

  const [th, bl, tg] = sale.tanggal.split("-")
  const hari = new Date(th, bl - 1, tg).toLocaleDateString("id-ID", { weekday: "long" })
  tulis(`${hari}, ${tg}/${bl}/${th}`, TEPI, 28, font(800, 15))
  garis(40)

  let y = 60
  for (const i of items) {
    for (const b of i.baris) {
      tulis(b, TEPI, y, font(700, 13))
      y += 17
    }
    tulis(`${i.qty} pcs · ${i.kirim ? "Dikirim" : "Dibawa"}`, TEPI, y, font(400, 12), "#667477")
    tulis(angka(i.qty * i.harga_satuan), LEBAR - TEPI, y, font(700, 13), "#10292b", "right")
    y += 23
  }
  garis(y - 12)
  tulis("Total", TEPI, y + 12, font(800, 15))
  tulis(`Rp ${angka(sale.total)}`, LEBAR - TEPI, y + 12, font(800, 15), "#10292b", "right")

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
