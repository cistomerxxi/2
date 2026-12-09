const LEBAR = 400
const GELAP = "#0f172a"
const BIRU = "#3b6fd8"

const font = (tebal, ukuran) => `${tebal} ${ukuran}px Nunito, sans-serif`
const angka = (n) => Math.round(n).toLocaleString("id-ID")

// ikon bergaya garis, kotak 24x24
const IKON = {
  kalender:
    "M8 2v4M16 2v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01",
  pintu: "M6 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14M2 20h20M14 12v.01",
  kran: "M3 7h8a5 5 0 0 1 5 5v1M13 13h6M16 16.5v.01M16 20v.01",
  shower: "M4 4l2.5 2.5M13.5 6.5a4.95 4.95 0 0 0-7 7M15 5L5 15M14 17v.01M10 16v.01M13 13v.01M16 10v.01M11 20v.01M17 14v.01M20 11v.01",
  kloset: "M7 3h10v5H7zM4 10h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM9 18v3h6v-3",
  wastafel: "M3 11h18a9 9 0 0 1-18 0zM12 11V5a2 2 0 0 1 2-2h2",
  cat: "M5 9h14v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM5 9a7 3 0 0 1 14 0M9 13v3M12 13v5M15 13v2",
  pipa: "M3 9h6v6H3zM15 9h6v6h-6zM9 12h6",
  lampu: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z",
  kunci: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  keramik: "M3 3h18v18H3zM3 12h18M12 3v18",
  kotak: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  tas: "M6 7h12l1 13H5zM9 7a3 3 0 0 1 6 0",
}

// urutan penting: pintu didahulukan karena nama seperti "PINTU PVC" juga memuat kata pipa
const ATURAN = [
  [/pintu|door/, "pintu"],
  [/grendel|kunci|engsel|handle|gembok/, "kunci"],
  [/shower/, "shower"],
  [/kloset|closet|toilet|\bwc\b|urinoir/, "kloset"],
  [/wastafel|basin/, "wastafel"],
  [/kran|keran|faucet|\btap\b|bib/, "kran"],
  [/\bcat\b|paint|plamir|nippon|dulux/, "cat"],
  [/lampu|lamp|led/, "lampu"],
  [/keramik|granit|lantai|tile/, "keramik"],
  [/pipa|pvc|fitting|sok|knie|elbow|\btee\b|socket|valve|stop/, "pipa"],
]

const pilihIkon = (nama) => {
  const n = nama.toLowerCase()
  return IKON[(ATURAN.find(([re]) => re.test(n)) ?? [0, "kotak"])[1]]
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

async function buatGambar(sale) {
  await Promise.all([600, 700, 800].map((w) => document.fonts.load(font(w, 13)))).catch(() => {})
  const canvas = document.createElement("canvas")
  let ctx = canvas.getContext("2d")
  ctx.font = font(700, 14)
  const items = sale.items.map((i) => {
    const brand = i.brand && !i.nama_produk.toLowerCase().includes(i.brand.toLowerCase()) ? ` ${i.brand}` : ""
    const nama = i.nama_produk + brand
    const baris = pecah(ctx, nama, LEBAR - 22 - 93 - 14)
    const status = "kirim" in i
    const isi = Math.max(60, baris.length * 18 + (status ? 31 : 4))
    return { ...i, nama, baris, status, isi, tinggi: isi + 20 }
  })
  const kartu = items.reduce((s, i) => s + i.tinggi, 0)
  const tinggi = 56 + kartu + 24

  canvas.width = LEBAR * 3
  canvas.height = tinggi * 3
  ctx = canvas.getContext("2d")
  ctx.scale(3, 3)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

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
  const ikon = (path, x, y, ukuran, warna, garis = 2) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(ukuran / 24, ukuran / 24)
    ctx.strokeStyle = warna
    ctx.lineWidth = garis
    ctx.stroke(new Path2D(path))
    ctx.restore()
  }

  kotak(0, 0, LEBAR, tinggi, 0, "#f3f6fd")

  // header: ikon kalender, garis pemisah, tanggal
  ikon(IKON.kalender, 16, 16, 24, BIRU)
  kotak(49, 14, 1, 28, 0, "#cbd5e6")
  const [th, bl, tg] = sale.tanggal.split("-")
  const judul = new Date(th, bl - 1, tg).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
  tulis(judul, 62, 35, font(800, 17), GELAP)

  // kartu putih berbayang lembut
  ctx.save()
  ctx.shadowColor = "rgba(30,50,110,0.10)"
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 2
  kotak(11, 56, LEBAR - 22, kartu, 16, "#fff")
  ctx.restore()

  let atas = 56
  items.forEach((i, n) => {
    if (n) kotak(21, atas, LEBAR - 42, 1, 0, "#e8edf6")
    const y0 = atas + 10

    // blok kiri: ikon sesuai nama barang dan jumlah
    kotak(21, y0, 51, 60, 12, "#eef2fb")
    ikon(pilihIkon(i.nama), 34.5, y0 + 8, 24, BIRU)
    tulis(`${Number(i.qty)} pcs`, 46.5, y0 + 51, font(800, 12), "#475569", "center")
    kotak(82, y0 + 2, 1, i.isi - 4, 0, "#dde3ef")

    // nama barang
    let y = y0 + 15
    for (const b of i.baris) {
      tulis(b, 93, y, font(700, 14), GELAP)
      y += 18
    }

    // status (tidak tersedia pada riwayat)
    if (i.status) {
      const teks = i.kirim ? "Dikirim" : "Dibawa"
      const warna = i.kirim ? ["#dcfce7", "#16a34a"] : ["#dbeafe", "#1d4ed8"]
      ctx.font = font(700, 12)
      const lebar = ctx.measureText(teks).width + 34
      const yp = y0 + i.isi - 21
      kotak(93, yp, lebar, 21, 11, warna[0])
      if (i.kirim) {
        ctx.fillStyle = "#22c55e"
        ctx.beginPath()
        ctx.arc(104, yp + 10.5, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = "#fff"
        ctx.lineWidth = 1.7
        ctx.beginPath()
        ctx.moveTo(100.8, yp + 10.8)
        ctx.lineTo(103, yp + 13)
        ctx.lineTo(107.4, yp + 8.2)
        ctx.stroke()
      } else {
        ikon(IKON.tas, 97, yp + 3.5, 14, warna[1], 2.2)
      }
      tulis(teks, 115, yp + 15, font(700, 12), warna[1])
    }

    tulis(`Rp ${angka(i.qty * i.harga_satuan)}`, LEBAR - 22, y0 + i.isi - 3, font(800, 18), GELAP, "right")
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
