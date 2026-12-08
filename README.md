# Sistem Penjualan

Aplikasi kasir & manajemen penjualan berbasis **React 19 + Vite + Tailwind CSS 4 + shadcn/ui (Radix)**
dengan backend **Supabase (PostgreSQL)**. Acuan utama data adalah tabel `products` pada project
Supabase `elte2`.

## Fitur

| Halaman | Isi |
| --- | --- |
| **Dashboard** | Omzet hari ini & 30 hari, grafik omzet harian dan produk terlaris (Recharts), transaksi terbaru |
| **Kasir** | Cari produk cepat (fungsi `search_products`, F2 untuk fokus), keranjang, item manual, kembalian, simpan via `create_sale`, nota PDF |
| **Penjualan** | Filter periode/metode/pelanggan, detail transaksi, cetak nota, ekspor Excel (transaksi + detail item) & laporan PDF, hapus (admin) |
| **Produk** | Cari & paging 7.800+ produk, tambah/ubah/nonaktifkan/hapus (admin), impor Excel via `import_products`, ekspor Excel & PDF |
| **Pelanggan** | Statistik dari view `customer_stats`, tambah/ubah/hapus, ekspor Excel |
| **Pengguna** | (admin) ubah peran admin/staf dan status aktif |

Pendukung: notifikasi **Sonner**, **jsPDF** + autotable, **ExcelJS**, **PWA** (bisa di-install & aset tersedia offline).

## Struktur database yang dipakai

- `products (id, nama, sku, harga, aktif, brand, cari)` — unik per `lower(nama)+lower(brand)` dan `sku`
- `sales`, `sale_items` (hapus sale → item ikut terhapus), `customers`, view `customer_stats`
- `profiles (role: admin|staf, aktif)` — user pertama otomatis admin, selanjutnya staf
- RPC: `search_products`, `create_sale`, `import_products`, `cancel_import`
- RLS: semua tabel hanya untuk user aktif; ubah produk/hapus data hanya admin

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # opsional — nilai default sudah mengarah ke project Supabase
npm run dev
```

## Deploy (GitHub Pages via GitHub Actions)

1. Buka **Settings → Pages** di repo ini, pilih **Source: GitHub Actions** (sekali saja).
2. Setiap push ke `main` akan menjalankan `.github/workflows/deploy.yml` (install → build → deploy).
3. Aplikasi tersedia di `https://<username>.github.io/<nama-repo>/`.

Opsional, di **Settings → Secrets and variables → Actions → Variables** bisa diisi
`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_APP_NAME`. Jika kosong, dipakai nilai default di
`src/lib/supabase.js` (publishable key memang aman dipublikasikan; data dilindungi RLS).

Di Supabase → **Authentication → URL Configuration**, tambahkan URL GitHub Pages ke *Site URL* /
*Redirect URLs* agar link email (reset password, dsb.) mengarah ke aplikasi.

## Menambah pengguna

Buat akun di Supabase Dashboard → Authentication → Users → **Add user**. Akun baru otomatis menjadi
`staf`; admin bisa mengubah peran di halaman **Pengguna**.

## Struktur folder

```
src/
  components/ui/     komponen gaya shadcn (button, dialog, table, …)
  components/        layout, product-picker, common
  hooks/             use-auth, use-debounce
  lib/               supabase client, utils (format Rupiah/tanggal), export (PDF/Excel)
  pages/             dashboard, kasir, penjualan, produk, pelanggan, pengguna, login
```
