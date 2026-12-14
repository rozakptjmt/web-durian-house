# DURIAN HOUSE v1.0 — Backend GAS (REST API) + Frontend GitHub Pages

Berdasarkan PRD Final v1.0 (13 Des 2026) dan desain Stitch. Arsitektur mengikuti skill **gas-pro-api** dan **github-pages-deploy-guide**.

```
durian-house-v2/
├── backend/                 ← tempel ke Apps Script (JANGAN di-push ke GitHub)
│   ├── Code.gs  Auth.gs  Produk.gs  Stok.gs  Pesanan.gs  Laporan.gs
│   └── appsscript.json     (zona waktu Asia/Makassar + setelan Web App)
└── frontend/                ← folder yang di-push ke GitHub Pages
    ├── index.html   css/style.css
    └── js/ config.js (ISI GAS_URL) core.js pelanggan.js staf.js staf2.js main.js
```

## A. Backend (Apps Script)
1. script.google.com → Proyek baru → nama **DURIAN HOUSE API**.
2. Project Settings → centang **Show "appsscript.json" manifest file** → ganti isinya dengan `backend/appsscript.json`.
3. Buat 6 file Script (`Code`, `Auth`, `Produk`, `Stok`, `Pesanan`, `Laporan`) dan tempel isinya. Tidak ada file HTML.
4. Jalankan fungsi **setupAppEnvironment** → beri izin → buka **Execution log**: catat **username `owner` dan PIN awal**.
   Setup membuat folder `DURIAN HOUSE/{Foto Produk, Bukti Bayar, Invoice PDF, Arsip}`, spreadsheet dengan 10 sheet sesuai PRD §4.1, data contoh, dan 2 trigger (batal otomatis tiap 15 menit; cadangan harian jam 02.00).
5. Deploy → New deployment → Web app → Execute as **Me**, Who has access **Anyone** → salin URL `/exec`.
6. Uji: `URL/exec?action=ping` → `{"success":true,...}`.
7. Ubah kode lagi? Deploy → Manage deployments → Edit → **New version** (URL tetap).

## B. Frontend (GitHub Pages)
1. Edit `frontend/js/config.js` → isi `GAS_URL`.
2. Dari dalam folder `frontend/`: `git init`, `git add .`, `git commit -m "Initial commit"`, `git branch -M main`, `git remote add origin https://github.com/USERNAME/durian-house.git`, `git push -u origin main` (password = Personal Access Token, scope `repo`).
3. Repo → Settings → Pages → Deploy from a branch → `main` / `(root)` → Enforce HTTPS.
4. Buka `https://USERNAME.github.io/durian-house/`. Update: `git add . && git commit -m "..." && git push`, lalu Ctrl+Shift+R.

## C. Pemakaian pertama
- Menu ☰ → **Masuk Staf** → `owner` + PIN awal → menu Pengguna: tambah Kasir; tombol 🔒 di atas: ganti PIN.
- Pengaturan: nama toko, WA (62…), rekening, unggah gambar QRIS, jam ambil, batas diskon kasir, lama reservasi, lebar struk 58/80 mm, ukuran buah.
- Produk: ubah harga/modal/promo, unggah foto (Drive), lalu **Stok → + Masuk** untuk mengisi stok nyata (stok awal 12 buah per produk hanyalah contoh).

## D. Kesesuaian PRD
| PRD | Status |
|---|---|
| §3 RBAC server-side (Owner/Kasir/Pelanggan), PIN hash+salt, sesi CacheService 6 jam, kunci 5× gagal | ✅ diuji |
| §4.1 10 sheet persis skema | ✅ + 3 kolom tambahan (`Pesanan.waktu_ambil`, `Pesanan.diskon_manual`, `Detail_Pesanan.promo_persen`) |
| §4.2 Drive 4 folder (foto publik; bukti/invoice privat, dilayani server) | ✅ |
| §5.1 Halaman pelanggan (beranda, detail, checkout, status, favorit) | ✅ |
| §5.2 Kasir/POS: grid, berat timbang, diskon berbatas, kembalian, struk 58/80 mm, PDF, WA | ✅ |
| §5.3 Owner: dasbor, produk/promo, stok, pelanggan, pengeluaran, laporan, pengguna, pengaturan | ✅ |
| §5.4 Alur 6 status + batal; stok reservasi → potong saat bayar | ✅ diuji |
| §5.5 Rumus stok, reservasi 2 jam (tunai: setelah waktu ambil), trigger berkala, koreksi wajib alasan | ✅ diuji |
| §5.6 WhatsApp: tautan `wa.me` per momen + penanda pesanan baru (polling 45 dtk) | ✅ (pengguna menekan "Kirim") |
| §5.7 Laporan: kartu, grafik, tabel+cari+filter, Excel, PDF, rumus omzet/laba | ✅ angka dasbor = laporan = tabel (diuji) |
| §5.8 Validasi: WA→62, hitung ulang server, kompres gambar ≤2 MB, nomor `DH-YYMMDD-XXXX` di dalam lock, tombol simpan nonaktif saat proses | ✅ |
| §6 Mitigasi kuota: batch read/write, cache katalog 10 mnt + stok 60 dtk, LockService | ✅ |
| §6 "Arsip berkala data lama" | ⚠️ baru cadangan harian spreadsheet (14 hari); arsip baris lama belum otomatis |
| §6 Banner Google pada web app | ➖ tidak muncul lagi karena frontend di GitHub Pages |
| §8.1 Struktur kode `Index/Kasir/Owner.html` | ↔ diganti frontend statis (sesuai skill yang Anda minta); modul `.gs` tetap sesuai PRD |

## E. Pengujian
Diuji otomatis dengan simulator GAS + DOM tiruan: **80 pemeriksaan backend** (stok terakhir hanya satu berhasil, stok setelah jual/batal/kedaluwarsa/rusak, kasir tak bisa fungsi Owner, pelanggan tak bisa lihat pesanan orang lain, total struk = pembayaran = laporan) dan **58 pemeriksaan alur UI** (pelanggan → kasir → owner).

**Belum teruji (wajib Anda cek):** tampilan di Android/iPhone sungguhan, `LockService` pada beban bersamaan nyata, konversi HTML→PDF oleh Google, unduhan Excel (memuat SheetJS dari CDN), cetak ke printer termal, dan uji coba Owner+Kasir 3 hari (PRD §8.4).

## F. Troubleshooting
- "URL backend belum diisi": `GAS_URL` masih placeholder.
- "Koneksi gagal": deployment belum *Anyone*, atau belum *New version* setelah ubah kode.
- Tanggal/jam keliru: pastikan `appsscript.json` terpasang (zona Asia/Makassar).
- CSS/JS 404 di Pages: struktur folder rata; pastikan `css/` dan `js/` ada.
- Foto produk tidak muncul: berkas harus di folder *Foto Produk* (dibagikan via link); aplikasi otomatis memakai ilustrasi bila gagal.
