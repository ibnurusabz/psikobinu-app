# psikobinu-app (PsikoNusa)

Platform **Psikotes Online untuk Kandidat** dan **Portal Admin HR** berbasis web statis (*zero-build*: HTML5, CSS3, dan Vanilla JavaScript).

## Fitur Utama

### Portal Kandidat
- Login menggunakan kode undangan/token (demo siap pakai: `PSY-DEMO1`, `PSY-DEMO2`).
- **4 Modul Tes Terpadu:**
  1. **Logika & Penalaran** — deret angka, silogisme, analogi verbal, penalaran numerik dengan navigator soal & penanda *Ragu-ragu*.
  2. **Ketelitian & Kecepatan (Kraepelin Mini)** — penjumlahan cepat 60 detik (dukungan keyboard `0–9` & keypad layar) dengan kurva konsistensi 4 kuartal.
  3. **Kepribadian DISC** — format *Most / Least* saling eksklusif per baris dengan skoring otomatis profil dominan & sekunder.
  4. **Integritas & SJT** — skenario etika kerja berbobot skor `1–4`.
- Timer real-time, auto-save (`localStorage`), dan pengawasan fokus ringan (*anti-cheat*: deteksi pindah tab, kehilangan fokus jendela, pencegahan copy teks).

### Portal Admin HR
- Dashboard KPI, grafik batang skor komposit, grafik donat distribusi DISC, peringkat kandidat teratas, dan catatan anti-cheat.
- Manajemen kandidat: pencarian, filter status & rekomendasi, tambah kandidat + auto-generate token, hapus kandidat, dan **Export CSV** (UTF-8 BOM).
- Laporan Psikogram lengkap: **Radar Chart** kompetensi, grafik **DISC**, interpretasi kekuatan/pengembangan, kurva konsistensi Kraepelin, log anti-cheat, keputusan/catatan HR, dan **Cetak / PDF**.
- Bank Soal (Logika, DISC, SJT) dan Pengaturan (*passing grade*, bobot skor, durasi modul, toleransi pindah tab, mode pratinjau hasil ke kandidat).

## Menjalankan Secara Lokal

- Buka `index.html` langsung di browser, atau jalankan server lokal Windows:
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8080
  ```
  Lalu buka `http://127.0.0.1:8080/`.

## Deploy ke Vercel

1. Import repositori ini di [Vercel](https://vercel.com/new).
2. Gunakan **Framework Preset:** `Other` (tanpa *Build Command* maupun *Output Directory*).
3. Klik **Deploy**.

> **Catatan:** Versi demo ini menyimpan data di `localStorage` masing-masing browser/perangkat. Untuk penggunaan seleksi sungguhan lintas perangkat, hubungkan ke database/backend API (misalnya Supabase) dan autentikasi HR.
