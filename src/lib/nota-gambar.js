const W = 766
const H = 300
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

function gambarHalaman(sale, items, no, total) {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")

  const tulis = (teks, x, y, f, warna, rata = "left") => {
    ctx.font = f
    ctx.fillStyle = warna
    ctx.textAlign = rata
    ctx.fillText(teks, x, y)
  }

  ctx.fillStyle = "#f9f8f5"
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = "#022f33"
  ctx.fillRect(0, 0, W, HEADER)

  // penanda emas + tanggal
  ctx.fillStyle = "#e9b866"
  bulat(ctx, 32, (HEADER - 44) / 2, 12, 44, 6)
  ctx.fill()
  tulis(labelTanggal(sale.tanggal), 62, 63, font(700, 31), "#ffffff")
  if (total > 1) tulis(`${no}/${total}`, W - MARGIN, 62, font(600, 22), "#9fb8ba", "right")

  const isi = items.reduce((s, i, n) => s + i.tinggi + (n ? GAP_CARD : 0), 0)
  let atas = HEADER + Math.max(MIN_V, (H - HEADER - isi) / 2)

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

    // riwayat tidak menyimpan status dibawa/dikirim
    if ("kirim" in i) {
      const label = i.kirim ? "Dikirim" : "Dibawa"
      ctx.font = font(400, 25)
      const px = x0 + ctx.measureText(pcs).width + 20
      ctx.font = font(700, 22)
      const pw = ctx.measureText(label).width + 40
      ctx.fillStyle = "#07454a"
      bulat(ctx, px, pillAtas, pw, PILL_H, PILL_H / 2)
      ctx.fill()
      tulis(label, px + 20, dasar, font(700, 22), "#ffffff")
    }

    tulis(`Rp ${angka(i.qty * i.harga_satuan)}`, W - MARGIN - PAD_X, dasar, font(700, 29), "#0f2d30", "right")
    atas += i.tinggi + GAP_CARD
  }

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Gagal membuat gambar"))), "image/png"))
}

/** Ukuran gambar tetap 766x300. Barang yang tidak muat dibuat jadi gambar berikutnya. */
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

  const ruang = H - HEADER - MIN_V * 2
  const halaman = [[]]
  let pakai = 0
  for (const i of items) {
    let ada = halaman[halaman.length - 1]
    if (ada.length && pakai + GAP_CARD + i.tinggi > ruang) {
      halaman.push([])
      pakai = 0
      ada = halaman[halaman.length - 1]
    }
    pakai += i.tinggi + (ada.length ? GAP_CARD : 0)
    ada.push(i)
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
