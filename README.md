# PlanF — Smart Financial Planner & Automatic Budgeting

Aplikasi web financial planner full-stack menggunakan **Next.js (App Router + TypeScript + Tailwind CSS v4)**, **Laravel 13 (Sanctum REST API)**, dan **MySQL**.

## Fitur Utama

1. **Automatic Budgeting Berbasis Tanggal & Deadline (`AutoBudgetService`)**
   - Menghitung batas aman belanja **harian**, **mingguan**, dan **total dana bebas** berdasarkan saldo cair saat ini, jadwal pemasukan rutin/ekspektasi, serta tanggal jatuh tempo setiap kewajiban.
   - Mendeteksi **titik kritis (bottleneck)** tanggal tagihan terdekat agar tidak pernah telat bayar.
   - **Proyeksi Arus Kas Kronologis** (grafik + tabel harian/event) selama 14, 30, atau 60 hari ke depan.
   - **Simulasi Belanja (What-If)**: uji dampak rencana pengeluaran terhadap seluruh kewajiban sebelum membeli.
2. **Pemasukan & Pengeluaran**
   - Pencatatan transaksi lengkap per dompet/rekening dan kategori (saldo otomatis ter-update).
   - Filter tipe, bulan, pencarian, progres budget per kategori, serta Export CSV.
3. **Daftar Kewajiban & Deadline**
   - Kelola tagihan rutin, cicilan, kartu kredit/utang, langganan, dan pajak lengkap dengan badge hitung mundur jatuh tempo & deteksi otomatis *overdue*.
   - Pembayaran penuh atau sebagian (parsial) yang otomatis mencatat pengeluaran, memotong saldo akun, dan menjadwalkan periode berikutnya jika berulang.
4. **Dompet/Rekening & Target Tabungan**
   - Pantau Net Worth (dana cair vs aset investasi) dan progres target tabungan (Dana Darurat, DP Rumah, dll).
5. **Multi-User Auth + Akun Demo + Light/Dark Mode**

## Cara Menjalankan (Lokal dengan Laragon MySQL)

### 1. Nyalakan MySQL di Laragon & Buat Database
Buka **Laragon** lalu klik **Start All** (atau start MySQL), kemudian buat database `planf`:

```powershell
& "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS planf CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 2. Jalankan Migrasi, Seeder, dan Server Laravel
```powershell
cd backend
php artisan migrate --seed
php artisan serve
```
API berjalan di `http://127.0.0.1:8000/api`.

### 3. Jalankan Frontend Next.js
Buka terminal baru:
```powershell
cd frontend
npm run dev
```
Buka browser ke `http://localhost:3000`.

### Akun Demo Siap Pakai
Klik tombol **"Coba Langsung dengan Akun Demo"** di halaman login, atau masuk manual dengan:
- **Email:** `demo@planf.id`
- **Password:** `password123`

## Deploy Gratis (Vercel + Render + TiDB Cloud)

Lihat panduan lengkap langkah demi langkah di [DEPLOY.md](./DEPLOY.md).
