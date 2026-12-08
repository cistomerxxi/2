import { APP_NAME } from "@/lib/supabase"
import { noNota, rupiah, tanggal, tanggalWaktu, angka } from "@/lib/utils"

function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function loadExcel() {
  const mod = await import("exceljs")
  return mod.default ?? mod
}

async function loadPdf() {
  const [{ jsPDF }, at] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
  const autoTable = at.autoTable ?? at.default
  return { jsPDF, autoTable }
}

/**
 * sheets: [{ name, columns: [{ header, key, width, numFmt }], rows: [{...}] }]
 */
export async function exportExcel(filename, sheets) {
  const ExcelJS = await loadExcel()
  const wb = new ExcelJS.Workbook()
  wb.creator = APP_NAME
  wb.created = new Date()
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31))
    ws.columns = s.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width ?? 16,
      style: c.numFmt ? { numFmt: c.numFmt } : undefined,
    }))
    ws.addRows(s.rows)
    const head = ws.getRow(1)
    head.font = { bold: true, color: { argb: "FFFFFFFF" } }
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F3D3E" } }
    head.alignment = { vertical: "middle" }
    head.height = 20
    ws.views = [{ state: "frozen", ySplit: 1 }]
    if (s.rows.length) {
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.columns.length } }
    }
  }
  const buf = await wb.xlsx.writeBuffer()
  download(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    filename,
  )
}

function cellText(v) {
  if (v === null || v === undefined) return ""
  if (typeof v === "object") {
    if (v instanceof Date) return v
    if ("result" in v) return v.result
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("")
    if ("text" in v) return v.text
    return ""
  }
  return v
}

/** Baca sheet pertama, baris 1 = header (dijadikan huruf kecil). */
export async function readExcel(file) {
  const ExcelJS = await loadExcel()
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  const ws = wb.worksheets[0]
  if (!ws) return { headers: [], rows: [] }
  const headers = []
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col] = String(cellText(cell.value) ?? "").trim().toLowerCase()
  })
  const rows = []
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const obj = { __row: rowNumber }
    let filled = false
    row.eachCell({ includeEmpty: false }, (cell, col) => {
      const h = headers[col]
      if (!h) return
      const v = cellText(cell.value)
      if (v !== "" && v !== null) filled = true
      obj[h] = v
    })
    if (filled) rows.push(obj)
  })
  return { headers: headers.filter(Boolean), rows }
}

function pdfHeader(doc, title, subtitle) {
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(15, 61, 62)
  doc.rect(0, 0, w, 22, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.text(APP_NAME, 14, 14)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.text(`Dicetak ${tanggalWaktu(new Date())}`, w - 14, 14, { align: "right" })
  doc.setTextColor(30, 30, 30)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(14)
  doc.text(title, 14, 34)
  if (subtitle) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    doc.setTextColor(100, 100, 100)
    doc.text(subtitle, 14, 40)
  }
  return subtitle ? 46 : 40
}

function pageNumbers(doc) {
  const n = doc.getNumberOfPages()
  const w = doc.internal.pageSize.getWidth()
  const h = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(140, 140, 140)
    doc.text(`Hal ${i} / ${n}`, w - 14, h - 8, { align: "right" })
  }
}

/**
 * columns: [{ header, dataKey, align }]
 */
export async function exportPdf({ filename, title, subtitle, columns, rows, foot, orientation = "p" }) {
  const { jsPDF, autoTable } = await loadPdf()
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" })
  const startY = pdfHeader(doc, title, subtitle)
  const columnStyles = {}
  columns.forEach((c) => {
    if (c.align) columnStyles[c.dataKey] = { halign: c.align }
  })
  autoTable(doc, {
    startY,
    columns: columns.map((c) => ({ header: c.header, dataKey: c.dataKey })),
    body: rows,
    foot: foot ? [foot] : undefined,
    showFoot: "lastPage",
    styles: { fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 61, 62] },
    footStyles: { fillColor: [244, 184, 96], textColor: [30, 30, 30], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 247, 244] },
    columnStyles,
    margin: { left: 14, right: 14 },
  })
  pageNumbers(doc)
  doc.save(filename)
}

/**
 * sale: { id, tanggal, pelanggan, metode_bayar, catatan, kasir, items: [{ nama_produk, qty, harga_satuan }] }
 */
export async function notaPdf(sale) {
  const { jsPDF, autoTable } = await loadPdf()
  const doc = new jsPDF({ unit: "mm", format: "a5" })
  const w = doc.internal.pageSize.getWidth()

  doc.setFillColor(15, 61, 62)
  doc.rect(0, 0, w, 20, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.text(APP_NAME, 10, 12.5)
  doc.setFontSize(10)
  doc.text("NOTA PENJUALAN", w - 10, 12.5, { align: "right" })

  doc.setTextColor(30, 30, 30)
  doc.setFontSize(9)
  const info = [
    ["No. Nota", noNota(sale.id)],
    ["Tanggal", tanggal(sale.tanggal, { day: "2-digit", month: "long", year: "numeric" })],
    ["Pelanggan", sale.pelanggan || "Umum"],
    ["Pembayaran", sale.metode_bayar || "-"],
  ]
  if (sale.kasir) info.push(["Kasir", sale.kasir])
  let y = 28
  info.forEach(([k, v]) => {
    doc.setFont("helvetica", "normal")
    doc.setTextColor(110, 110, 110)
    doc.text(k, 10, y)
    doc.setTextColor(30, 30, 30)
    doc.setFont("helvetica", "bold")
    doc.text(String(v), 36, y)
    y += 5
  })

  const items = sale.items || []
  const total = items.reduce((s, i) => s + Number(i.qty) * Number(i.harga_satuan), 0)
  autoTable(doc, {
    startY: y + 2,
    head: [["Produk", "Qty", "Harga", "Subtotal"]],
    body: items.map((i) => [
      i.nama_produk,
      angka(i.qty),
      rupiah(i.harga_satuan),
      rupiah(Number(i.qty) * Number(i.harga_satuan)),
    ]),
    foot: [["TOTAL", "", "", rupiah(total)]],
    styles: { fontSize: 8, cellPadding: 1.6 },
    headStyles: { fillColor: [15, 61, 62] },
    footStyles: { fillColor: [244, 184, 96], textColor: [30, 30, 30], fontStyle: "bold" },
    columnStyles: {
      1: { halign: "right", cellWidth: 12 },
      2: { halign: "right", cellWidth: 26 },
      3: { halign: "right", cellWidth: 28 },
    },
    margin: { left: 10, right: 10 },
  })

  let fy = doc.lastAutoTable.finalY + 8
  if (sale.catatan) {
    doc.setFont("helvetica", "italic")
    doc.setFontSize(8)
    doc.setTextColor(90, 90, 90)
    doc.text(doc.splitTextToSize(`Catatan: ${sale.catatan}`, w - 20), 10, fy)
    fy += 8
  }
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(120, 120, 120)
  doc.text("Terima kasih atas pembelian Anda.", w / 2, fy + 4, { align: "center" })
  doc.save(`${noNota(sale.id)}.pdf`)
}
