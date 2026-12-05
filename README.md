<p align="center">
  <strong>PMR Wira SKANSA</strong><br>
  Portal hasil seleksi PMR Wira, SMK Negeri 1 Sukoharjo.
</p>

<p align="center">
  <a href="https://github.com/frzz969/pmr-wira-skansa/actions/workflows/deploy.yml"><img src="https://github.com/frzz969/pmr-wira-skansa/actions/workflows/deploy.yml/badge.svg" alt="Deploy to GitHub Pages"></a>
  <img src="https://img.shields.io/badge/Astro-static-7C3AED?logo=astro&logoColor=white" alt="Astro static">
  <img src="https://img.shields.io/badge/backend-none-3F3F46" alt="No backend">
</p>

<p align="center">
  <a href="https://frzz969.github.io/pmr-wira-skansa/">Situs live</a>
  · <a href="https://frzz969.github.io/pmr-wira-skansa/cek-hasil/">Cek hasil</a>
  · <a href="https://frzz969.github.io/pmr-wira-skansa/informasi/">Informasi</a>
  · <a href="https://frzz969.github.io/pmr-wira-skansa/rekrutmen/">Rekrutmen</a>
</p>

---

## Ringkasan

Portal statis PMR Wira SMK Negeri 1 Sukoharjo. Astro, output statis, **tanpa backend**. Motto: *Siamo Tutti Fratelli*. Tahun: 2025/2026.

| Area | Detail |
|------|--------|
| **Teknologi** | Astro (static), TypeScript, CSS native |
| **Data** | JSON di `public/data/site-config.json`, field `participants` |
| **Backend** | Tidak ada. Tanpa React, Next.js, Supabase, server |
| **Auth** | Hanya penghalang UI lokal per perangkat, **bukan autentikasi server** |
| **Deploy** | GitHub Pages, konfigurasi proyek: `output: 'static'`, `site`, `base` |

## Stack

- Astro (static)
- TypeScript (logic)
- CSS native
- Data JSON: `public/data/site-config.json`
- Tanpa React/Next.js/Supabase/server

## Halaman

| Route | Fungsi |
|-------|--------|
| `/` | Beranda |
| `/rekrutmen/` | Rekrutmen |
| `/cek-hasil/` | Cek hasil seleksi |
| `/informasi/` | FAQ dan kontak |
| `/diterima/` | Info peserta lolos |
| `/login/` | Halaman masuk admin lokal |
| `/admin/` | Admin lokal (client-side) |

## Data peserta

- 47 entri ada di `public/data/site-config.json` pada field `participants`.
- Kunci lookup tetap `Nama|Kelas`. Nilai status: `Lolos` atau `Tidak Lolos`.
- Data peserta tidak diubah dari versi sebelumnya.

## Cek hasil

- Pencocokan nama dan kelas bersifat **persis**, termasuk huruf besar dan spasi.
- Hasil hanya tampil setelah `status: "open"` dan waktu `publishAt` terlampaui.
- `status: "closed"` menahan hasil walau jadwal publish sudah lewat.
- Status `closed`, `scheduled`, dan hasil tidak ditemukan memakai tampilan netral.

## Login dan admin (client-side)

Route login: `/login/`.

Alur lokal:

1. Buka `/login/` dan masukkan PIN.
2. Bila PIN cocok, browser menyimpan status masuk di `localStorage`, lalu halaman pindah ke `/admin/`.
3. Tombol keluar menghapus status masuk dari `localStorage`.
4. Setelah keluar, `/admin/` kembali mengarahkan ke `/login/`.

`/admin/` menyimpan perubahan ke `localStorage` browser, bukan ke server. PIN bawaan hanya penghalang UI lokal, **bukan autentikasi server**. Siapa pun yang membuka halaman ini dapat melihat dan mengubah kode serta data lokalnya sendiri. Status admin dan status masuk hanya berlaku di perangkat dan browser yang dipakai. Keduanya tidak memberi hak akses nyata, tidak terverifikasi server, dan tidak berlaku di perangkat lain.

### Fitur admin lokal

- Atur pengumuman, jadwal, kontak, catatan koreksi, dan link WhatsApp.
- CRUD peserta lokal; kunci `Nama|Kelas`; filter nama/kelas + status; snapshot sebelum perubahan.
- Import CSV: validasi baris, pratinjau, laporan baris ditolak.
- Export/import JSON config.
- Snapshot lokal, pulihkan snapshot terakhir, reset ke default.
- Audit log lokal di `localStorage` (kunci `pmr_admin_audit`, maksimal 200 entri).
- Konfirmasi tindakan destruktif; toast + status form.
- Preview publik `/cek-hasil/`.
- Centang checklist di `/diterima/` hanya tersimpan di browser setempat.

### Publish ke semua pengunjung

1. Ubah data di admin.
2. Export JSON.
3. Ganti `public/data/site-config.json`.
4. Commit dan deploy.

## Keterbatasan

- Tidak ada akun, login server, atau pembatasan akses nyata. `/login/` hanya penghalang UI lokal.
- PIN dan status masuk bisa dibaca, diubah, atau dihapus oleh pemakai perangkat.
- Status admin tidak dikirim ke server dan tidak melindungi data apa pun.
- Data lokal tiap browser berbeda dan tidak tersinkron.
- Audit log lokal bisa dihapus atau dipalsukan oleh pemakai perangkat.
- Jangan simpan data sensitif di config karena file JSON ikut ter-publicasi.

## Dev, build, test

```bash
npm install
npm run dev
npm run test
npm run build
npm run preview
```

Build output: `dist/` (statis).

## Deploy GitHub Pages

Sumber **GitHub Actions**: `.github/workflows/deploy.yml`. Workflow `npm ci`, `npm test`, `npm run build`, upload `./dist`, `actions/deploy-pages`.

- `astro.config.mjs`: `output: 'static'`, `site`, dan `base` untuk project page.
- Deploy isi `dist/` ke GitHub Pages (Actions atau branch `gh-pages`).
- Jika nama repo berubah, update `site` dan `base` di `astro.config.mjs`.
- Situs: `https://frzz969.github.io/pmr-wira-skansa/`.

## Lainnya

Baca [`AGENTS.md`](AGENTS.md) untuk kontrak agen, aturan hard, dan arah desain. Task redesign lengkap: [`todo.md`](todo.md); backup mentah: [`todo.original.md`](todo.original.md).
