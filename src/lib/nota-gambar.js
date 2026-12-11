const W = 766
const H_MIN = 300
const HEADER = 104
const MARGIN = 30
const PAD_X = 32
const LH = 34
const PILL_H = 40
const GAP_CARD = 14
const MIN_V = 18
const FONT_STACK = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]

const font = (tebal, ukuran) => `${tebal} ${ukuran}px ${FONT_STACK}`
const angka = (n) => Math.round(n).toLocaleString("id-ID")

/** Contoh hasil: "Kamis, 25 Mei 2026" */
function labelTanggal(iso) {
  const [th, bl, tg] = String(iso).slice(0, 10).split("-").map(Number)
  return `${HARI[new Date(th, bl - 1, tg).getDay()]}, ${tg} ${BULAN[bl - 1]} ${th}`
}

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

function bulat(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Logo kecil di dalam pil: truk (dikirim) atau keranjang (dibawa), digambar pada kotak 24x24 */
function gambarIkon(ctx, kirim, x, y, ukuran, warna) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(ukuran / 24, ukuran / 24)
  ctx.strokeStyle = warna
  ctx.lineWidth = 2
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  if (kirim) {
    // bak
    ctx.beginPath()
    ctx.moveTo(4, 17)
    ctx.lineTo(2, 17)
    ctx.lineTo(2, 5)
    ctx.lineTo(14, 5)
    ctx.lineTo(14, 17)
    ctx.moveTo(9, 17)
    ctx.lineTo(15, 17)
    ctx.stroke()
    // kabin
    ctx.beginPath()
    ctx.moveTo(14, 9)
    ctx.lineTo(18, 9)
    ctx.lineTo(22, 13)
    ctx.lineTo(22, 17)
    ctx.lineTo(20, 17)
    ctx.stroke()
    // roda
    ctx.beginPath()
    ctx.arc(7, 18, 2, 0, Math.PI * 2)
    ctx.moveTo(19, 18)
    ctx.arc(17, 18, 2, 0, Math.PI * 2)
    ctx.stroke()
  } else {
    // keranjang: bibir, badan, tali, sekat
    ctx.beginPath()
    ctx.moveTo(2, 11)
    ctx.lineTo(22, 11)
    ctx.moveTo(4, 11)
    ctx.lineTo(6, 19)
    ctx.lineTo(18, 19)
    ctx.lineTo(20, 11)
    ctx.moveTo(7, 11)
    ctx.lineTo(10, 5)
    ctx.moveTo(17, 11)
    ctx.lineTo(14, 5)
    ctx.moveTo(10, 11)
    ctx.lineTo(10, 19)
    ctx.moveTo(14, 11)
    ctx.lineTo(14, 19)
    ctx.stroke()
  }
  ctx.restore()
}

/** Satu gambar berisi semua barang. Lebar tetap 766, tinggi menyesuaikan (minimal 300). */
function gambarNota(sale, items) {
  const isi = items.reduce((s, i, n) => s + i.tinggi + (n ? GAP_CARD : 0), 0)
  const tinggi = Math.max(H_MIN, HEADER + MIN_V * 2 + isi)

  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = tinggi
  const ctx = canvas.getContext("2d")

  const tulis = (teks, x, y, f, warna, rata = "left") => {
    ctx.font = f
    ctx.fillStyle = warna
    ctx.textAlign = rata
    ctx.fillText(teks, x, y)
  }

  ctx.fillStyle = "#f9f8f5"
  ctx.fillRect(0, 0, W, tinggi)
  ctx.fillStyle = "#022f33"
  ctx.fillRect(0, 0, W, HEADER)

  // penanda emas + tanggal
  ctx.fillStyle = "#e9b866"
  bulat(ctx, 32, (HEADER - 44) / 2, 12, 44, 6)
  ctx.fill()
  tulis(labelTanggal(sale.tanggal), 62, 63, font(700, 31), "#ffffff")

  let atas = HEADER + (tinggi - HEADER - isi) / 2

  for (const i of items) {
    // kartu putih membulat
    bulat(ctx, MARGIN, atas, W - MARGIN * 2, i.tinggi, 22)
    ctx.fillStyle = "#ffffff"
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = "#dcdad3"
    ctx.stroke()

    const x0 = MARGIN + PAD_X
    let y = atas + 47
    for (const b of i.baris) {
      tulis(b, x0, y, font(600, 28), "#10292b")
      y += LH
    }

    const pillAtas = atas + 22 + i.baris.length * LH + 12
    const dasar = pillAtas + 28
    const pcs = `${Number(i.qty)} pcs`
    tulis(pcs, x0, dasar, font(400, 25), "#7b8789")

    if ("kirim" in i) {
      const label = i.kirim ? "Dikirim" : "Dibawa"
      const IKON = 22
      ctx.font = font(400, 25)
      const px = x0 + ctx.measureText(pcs).width + 20
      ctx.font = font(700, 22)
      const pw = 16 + IKON + 8 + ctx.measureText(label).width + 18
      ctx.fillStyle = "#07454a"
      bulat(ctx, px, pillAtas, pw, PILL_H, PILL_H / 2)
      ctx.fill()
      gambarIkon(ctx, !!i.kirim, px + 16, pillAtas + (PILL_H - IKON) / 2, IKON, "#ffffff")
      tulis(label, px + 16 + IKON + 8, dasar, font(700, 22), "#ffffff")
    }

    tulis(`Rp ${angka(i.qty * i.harga_satuan)}`, W - MARGIN - PAD_X, dasar, font(700, 29), "#0f2d30", "right")
    atas += i.tinggi + GAP_CARD
  }

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Gagal membuat gambar"))), "image/png"))
}

async function buatGambar(sale) {
  const ukur = document.createElement("canvas").getContext("2d")
  ukur.font = font(600, 28)
  const maks = W - MARGIN * 2 - PAD_X * 2

  const items = sale.items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    let baris = pecah(ukur, i.nama_produk + brand, maks)
    // nama + brand paling banyak 2 baris
    if (baris.length > 2) baris = [baris[0], baris.slice(1).join(" ")]
    baris = baris.map((b) => potong(ukur, b, maks))
    return { ...i, baris, tinggi: 22 + baris.length * LH + 12 + PILL_H + 18 }
  })

  return gambarNota(sale, items)
}

/** Bagikan nota sebagai satu gambar; jika browser tidak mendukung, unduh. Mengembalikan true bila diunduh. */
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
