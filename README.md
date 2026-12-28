# Dashboard Kost

Aplikasi web untuk pemilik kost: kamar, penghuni, tagihan otomatis, pengingat WhatsApp, dan keuangan.
React + TypeScript, Supabase (PostgreSQL dan login Google), Cloudflare Workers.

## Mencoba di komputer

Butuh [Node.js](https://nodejs.org) 22 atau lebih baru.

```
npm install
npm run dev
```

Buka alamat yang muncul, lalu tekan **Coba dengan data contoh**. Supabase belum diperlukan.

## Memasang untuk publik

### 1. Buat project Supabase
1. Masuk ke supabase.com, buat project baru. Pilih region Asia Tenggara terdekat.
2. Simpan password database di tempat aman. Aplikasi ini tidak memakainya.

### 2. Buat tabel dan aturan keamanan
1. Buka **SQL Editor**, buat query baru.
2. Tempel seluruh isi `supabase/migrations/0001_awal.sql`, lalu **Run**. Cukup sekali.
3. Buat query baru lagi, tempel `supabase/migrations/0002_pemasukan.sql`, lalu **Run**. Kalau 0001 sudah pernah dijalankan, cukup jalankan yang ini.
4. Buka **Table Editor**. Harus ada 9 tabel dan semuanya memakai RLS.

### 3. Aktifkan login Google
1. Di Supabase: **Authentication > Sign In / Providers > Google**. Salin **Callback URL**.
2. Di Google Cloud Console: buat project, isi **OAuth consent screen** (External), lalu buat **OAuth client ID** jenis **Web application**. Tempel Callback URL tadi di **Authorized redirect URIs**.
3. Salin Client ID dan Client Secret ke halaman Google di Supabase, lalu aktifkan. Client Secret hanya boleh ada di sini.
4. Matikan provider **Email**, dan pastikan **Anonymous sign-ins** mati.
5. Sebelum dibuka untuk umum, ubah status aplikasi di Google dari *Testing* ke *In production*.

### 4. Isi kunci
1. Salin `.env.example` menjadi `.env`.
2. Isi URL project dan **publishable key** (`sb_publishable_...`) dari halaman API Keys.
3. Jangan pernah memakai **secret key** (`sb_secret_...`). Build akan berhenti kalau itu terjadi.

### 5. Tayangkan di Cloudflare
1. Unggah kode ke GitHub. File `.env` sudah dikecualikan.
2. Di Cloudflare: **Workers & Pages > Create > Import a repository**.
3. Build command `npm run build`, deploy command `npx wrangler deploy`.
4. Di **Build variables** isi `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, dan `VITE_KONTAK`.
5. Di Supabase: **Authentication > URL Configuration**. Isi **Site URL** dengan alamat aplikasi, dan **Redirect URLs** dengan alamat yang sama persis diakhiri `/`. Jangan pakai tanda `*`. Untuk mencoba di komputer, tambahkan `http://localhost:5173/`.

### 6. Periksa sebelum dibagikan
- [ ] Login dengan dua akun Google berbeda. Data akun pertama tidak boleh terlihat di akun kedua.
- [ ] Buka **Security Advisor** di Supabase. Peringatan tentang fungsi `hapus_akun` memang disengaja: fungsi itu hanya menghapus akun pemanggilnya. Selain itu harus bersih.
- [ ] Aktifkan verifikasi dua langkah di akun Supabase, Google, GitHub, dan Cloudflare milikmu.
- [ ] Baca halaman Privasi dan sesuaikan isinya.

## Peta

Tanpa pengaturan apa pun, aplikasi memakai peta gratis OpenStreetMap, dan pencariannya memakai Nominatim. Baca [aturan pakai Nominatim](https://operations.osmfoundation.org/policies/nominatim/): paling banyak 1 pencarian per detik untuk seluruh pengguna aplikasi, tanpa saran otomatis saat mengetik, dan sumbernya harus tertulis di peta. Kalau diminta berhenti atau pengguna sudah banyak, isi `VITE_CARI_OSM=0` untuk mematikan pencarian, atau pakai Google Maps.

Untuk memakai **Google Maps** (dengan saran otomatis saat mengetik):
1. Di Google Cloud Console, pasang akun penagihan (perlu kartu), lalu aktifkan **Maps JavaScript API** dan **Places API (New)**.
2. Buat API key. Di **Application restrictions** pilih **Websites** dan isi hanya alamat aplikasimu. Di **API restrictions** pilih hanya dua API tadi. Kunci ini terlihat publik, jadi pembatasan ini wajib.
3. Turunkan kuota harian kedua API dan pasang **budget alert** supaya tidak ada tagihan mengejutkan.
4. Isi `VITE_GOOGLE_MAPS_KEY` di Build variables Cloudflare, lalu deploy ulang.

Kalau Google gagal dimuat, aplikasi otomatis kembali ke peta gratis. Saat kunci Google diisi, CSP dilonggarkan untuk domain Google dan gaya inline; skrip inline tetap diblokir.

## Keamanan yang sudah dipasang

| Risiko | Perlindungan |
|---|---|
| Melihat data pemilik lain | Row Level Security di semua tabel; relasi antar tabel ikut memeriksa pemilik |
| Akses tanpa login | Izin `anon` dicabut dari semua tabel dan fungsi |
| Kunci rahasia bocor | Aplikasi hanya memakai publishable key; build menolak secret key |
| Penyisipan kode (XSS) | Semua isian tampil sebagai teks; CSP hanya mengizinkan skrip sendiri |
| Ditempel di situs lain | `frame-ancestors 'none'` |
| Satu akun memenuhi database | Batas jumlah baris dan panjang teks per akun |
| Angka tidak masuk akal | Pembayaran tidak bisa melebihi tagihan; satu kamar tidak bisa disewa dua orang |
| Rumus berbahaya di file CSV | Sel yang diawali `=`, `+`, `-`, `@` dinetralkan |

`npm test` menjalankan 56 uji, 49 di antaranya menguji database, termasuk percobaan mengakses data akun lain.

## Batasan paket gratis Supabase
- Project dijeda setelah sekitar 1 minggu tanpa aktivitas, dan perlu dihidupkan lagi dari dashboard.
- Tidak ada backup otomatis. Unduh data secara berkala dari halaman Akun, atau pakai paket berbayar kalau sudah banyak pengguna.

## Susunan kode
- `supabase/migrations/` tabel, aturan keamanan, dan fungsi database
- `src/hitung.ts` semua hitungan uang, tanggal, dan status
- `src/bagian.ts` rumus tiap bagian di Keuangan. Tambah bagian baru di sini, dan tambahkan jenisnya di database
- `src/supabase.ts`, `src/demo.ts` sumber data sungguhan dan data contoh
- `src/halaman/` tampilan tiap halaman
