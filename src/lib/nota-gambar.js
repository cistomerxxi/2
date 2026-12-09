const LEBAR = 320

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
    const baris = pecah(ctx, i.nama_produk + brand, LEBAR - 52)
    return { ...i, baris, tinggi: baris.length * 17 + 36 }
  })
  const kartu = items.reduce((s, i) => s + i.tinggi, 0)
  const tinggi = 48 + 12 + kartu + 12

  canvas.width = LEBAR * 3
  canvas.height = tinggi * 3
  ctx = canvas.getContext("2d")
  ctx.scale(3, 3)

  const kotak = (x, y, w, h, r, warna) => {
    ctx.fillStyle = warna
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  const tulis = (teks, x, y, f, warna, rata = "left") => {
    ctx.font = f
    ctx.fillStyle = warna
    ctx.textAlign = rata
    ctx.fillText(teks, x, y)
  }

  // warna mengikuti tampilan web
  kotak(0, 0, LEBAR, tinggi, 0, "#f9f8f5")
  kotak(0, 0, LEBAR, 48, 0, "#012e31")
  kotak(14, 14, 5, 20, 3, "#ebb362")
  const [th, bl, tg] = sale.tanggal.split("-")
  const judul = new Date(th, bl - 1, tg).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
  tulis(judul, 28, 29, font(800, 15), "#fff")

  kotak(12, 60, LEBAR - 24, kartu, 12, "#e4e2dc")
  kotak(13, 61, LEBAR - 26, kartu - 2, 11, "#fff")

  let atas = 60
  items.forEach((i, n) => {
    if (n) kotak(13, atas, LEBAR - 26, 1, 0, "#e4e2dc")
    let y = atas + 20
    for (const b of i.baris) {
      tulis(b, 26, y, font(700, 13), "#10292b")
      y += 17
    }
    y += 4
    // jumlah paling menonjol: besar, tebal, gelap
    const qty = `${Number(i.qty)} pcs`
    tulis(qty, 26, y, font(800, 15), "#10292b")
    // riwayat tidak menyimpan status dibawa/dikirim; status dibuat kecil dan lembut
    if ("kirim" in i) {
      const status = i.kirim ? "Dikirim" : "Dibawa"
      const x = 34 + ctx.measureText(qty).width
      ctx.font = font(600, 10)
      kotak(x, y - 11, ctx.measureText(status).width + 12, 15, 8, "#e3eeed")
      tulis(status, x + 6, y - 0.5, font(600, 10), "#2f5d60")
    }
    // harga dibedakan dari judul: lebih besar dan berwarna hijau
    tulis(`Rp ${angka(i.qty * i.harga_satuan)}`, LEBAR - 26, y + 1, font(800, 15), "#0d7a5f", "right")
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
