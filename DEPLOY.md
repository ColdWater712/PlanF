# Panduan Deploy Gratis PlanF (TiDB Cloud + Render + Vercel)

Panduan ini memakai tier gratis dari **TiDB Cloud Starter** (database MySQL), **Render** (backend Laravel via Docker), dan **Vercel** (frontend Next.js).

---

## 1. Buat Database di TiDB Cloud

1. Daftar / masuk ke [TiDB Cloud](https://tidbcloud.com/).
2. Buat cluster baru dengan paket **Starter** (gratis), pilih region **AWS Singapore (`ap-southeast-1`)**.
3. Klik **Connect** pada cluster yang sudah aktif, lalu klik **Generate Password** dan simpan kredensial berikut:
   - **Host** (`gateway01.ap-southeast-1.prod.aws.tidbcloud.com`, atau sesuai tampilan dashboard)
   - **Port**: `4000`
   - **User** (format biasanya `<prefix>.root`)
   - **Password**
4. Buka **SQL Editor** di dashboard TiDB Cloud, lalu jalankan:
   ```sql
   CREATE DATABASE planf;
   ```

---

## 2. Generate `APP_KEY` Laravel

Di komputer lokal (dari folder `backend`), jalankan:

```powershell
cd backend
php artisan key:generate --show
```

Salin hasil string `base64:...` yang muncul.

---

## 3. Deploy Backend ke Render (Blueprint)

1. Daftar / masuk ke [Render](https://render.com/) menggunakan akun GitHub.
2. Pilih **New** → **Blueprint**, lalu pilih repository `ColdWater712/PlanF`.
3. Render akan membaca file `render.yaml` di root repository dan meminta nilai environment variable berikut:
   - `APP_KEY`: paste `base64:...` dari langkah 2.
   - `DB_HOST`: host TiDB Cloud.
   - `DB_USERNAME`: user TiDB Cloud (`<prefix>.root`).
   - `DB_PASSWORD`: password TiDB Cloud.
   - `CORS_ALLOWED_ORIGINS`: isi sementara `http://localhost:3000` (nanti diganti dengan URL Vercel).
4. Klik **Apply / Deploy** dan tunggu hingga build Docker selesai.
5. Uji endpoint health di browser:
   ```
   https://<nama-service>.onrender.com/api/health
   ```
   Pastikan muncul `{"status":"ok","app":"PlanF API"}`.
6. **Penting:** Saat pertama kali menyala, `start.sh` otomatis menjalankan `php artisan migrate --force` dan `db:seed --force` (karena `RUN_SEED=true`) untuk membuat akun demo (`demo@planf.id`). Setelah deploy pertama sukses, ubah `RUN_SEED` di dashboard Render menjadi **`false`** agar data demo tidak ter-reset setiap kali container restart atau bangun dari sleep.

---

## 4. Deploy Frontend ke Vercel

1. Daftar / masuk ke [Vercel](https://vercel.com/) dengan akun GitHub.
2. Klik **Add New...** → **Project**, lalu import repository `ColdWater712/PlanF`.
3. Atur **Root Directory** menjadi `frontend`.
4. Di bagian **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_API_URL` = `https://<nama-service>.onrender.com/api` (ganti sesuai URL Render Anda, tanpa trailing slash).
5. Klik **Deploy**.

---

## 5. Hubungkan CORS Render ke Domain Vercel

1. Salin URL produksi Vercel Anda (misalnya `https://planf.vercel.app`).
2. Kembali ke dashboard **Render** → service `planf-api` → **Environment**.
3. Ubah `CORS_ALLOWED_ORIGINS` menjadi `https://planf.vercel.app` (jika lebih dari satu domain, pisahkan dengan koma).
4. Simpan perubahan — Render akan otomatis redeploy, dan aplikasi siap digunakan.

---

## Catatan Penting

- **Render Free Tier (Sleep):** Service gratis Render akan tidur setelah ~15 menit tidak ada request. Request pertama setelah tidur membutuhkan waktu ~30–60 detik untuk bangun (*cold start*).
- **Vercel Hobby Plan:** Hanya untuk penggunaan pribadi / non-komersial.
- **Perubahan `NEXT_PUBLIC_API_URL`:** Variabel ini dibake saat build Next.js. Setiap kali mengubah `NEXT_PUBLIC_API_URL` di Vercel, lakukan **Redeploy** agar perubahan berlaku.
