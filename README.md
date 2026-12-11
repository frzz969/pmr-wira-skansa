# PMR Wira SKANSA

Portal statis hasil seleksi PMR Wira SMK Negeri 1 Sukoharjo.

[![Deploy to GitHub Pages](https://github.com/frzz969/pmr-wira-skansa/actions/workflows/deploy.yml/badge.svg)](https://github.com/frzz969/pmr-wira-skansa/actions/workflows/deploy.yml)
![Astro static](https://img.shields.io/badge/Astro-static-7C3AED?logo=astro&logoColor=white)
![Backend](https://img.shields.io/badge/backend-none-3F3F46)

[Situs live](https://frzz969.github.io/pmr-wira-skansa/) · [Cek hasil](https://frzz969.github.io/pmr-wira-skansa/cek-hasil/) · [Informasi](https://frzz969.github.io/pmr-wira-skansa/informasi/) · [Rekrutmen](https://frzz969.github.io/pmr-wira-skansa/rekrutmen/)

## Overview

Portal statis PMR Wira SMK Negeri 1 Sukoharjo. Dibangun dengan Astro (output statis), **tanpa backend**. Motto: *Siamo Tutti Fratelli*. Tahun: 2025/2026.

| Area | Detail |
| --- | --- |
| Teknologi | Astro (static), TypeScript, CSS native |
| Data | JSON di `public/data/site-config.json`, field `participants` |
| Backend | Tidak ada. Tanpa React, Next.js, Supabase, server |
| Auth | Hanya penghalang UI lokal per perangkat, **bukan autentikasi server** |
| Deploy | GitHub Pages, konfigurasi proyek: `output: 'static'`, `site`, `base` |

## Features

- **Cek hasil seleksi**: pencocokan nama dan kelas bersifat **persis** (termasuk huruf besar dan spasi).
- **Gate publish**: hasil tampil hanya setelah `status: "open"` dan waktu `publishAt` terlampaui. `status: "closed"` menahan hasil walau jadwal publish sudah lewat.
- **Status netral**: status `closed`, `scheduled`, dan hasil tidak ditemukan memakai tampilan netral.
- **Admin lokal (client-side)**: atur pengumuman, jadwal, kontak, catatan koreksi, link WhatsApp; CRUD peserta lokal; import CSV (validasi/pratinjau/laporan baris ditolak); export/import JSON config; snapshot lokal + pulihkan + reset; audit log lokal (`localStorage`, kunci `pmr_admin_audit`, maks. 200 entri); preview publik `/cek-hasil/`.
- **Checklist `/diterima/`**: centang hanya tersimpan di browser setempat.

### Halaman

| Route | Fungsi |
| --- | --- |
| `/` | Beranda |
| `/rekrutmen/` | Rekrutmen |
| `/cek-hasil/` | Cek hasil seleksi |
| `/informasi/` | FAQ dan kontak |
| `/diterima/` | Info peserta lolos |
| `/login/` | Halaman masuk admin lokal |
| `/admin/` | Admin lokal (client-side) |

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Astro (static output) |
| Language | TypeScript |
| Styling | CSS native |
| Data | JSON (`public/data/site-config.json`) |
| Testing | Vitest |
| Deploy | GitHub Pages (GitHub Actions) |

## Project Structure

```text
.github/workflows/   deploy GitHub Pages (deploy.yml)
public/data/         site-config.json (config + participants)
src/pages/           route Astro (index, rekrutmen, cek-hasil, informasi, diterima, login, admin, struktur)
src/                 komponen, layout, style, util
tests/               test Vitest
astro.config.mjs     output static, site, base
```

## Requirements

- Node.js + npm

## Installation

```bash
npm install
```

## Usage

### Dev, build, test

```bash
npm run dev
npm run test
npm run build
npm run preview
```

Build output: `dist/` (statis).

### Data peserta

- 47 entri ada di `public/data/site-config.json` pada field `participants`.
- Kunci lookup tetap `Nama|Kelas`. Nilai status: `Lolos` atau `Tidak Lolos`.
- Data peserta tidak diubah dari versi sebelumnya.

### Login dan admin (client-side)

Route login: `/login/`.

Alur lokal:

1. Buka `/login/` dan masukkan PIN.
2. Bila PIN cocok, browser menyimpan status masuk di `localStorage`, lalu halaman pindah ke `/admin/`.
3. Tombol keluar menghapus status masuk dari `localStorage`.
4. Setelah keluar, `/admin/` kembali mengarahkan ke `/login/`.

`/admin/` menyimpan perubahan ke `localStorage` browser, bukan ke server. PIN bawaan hanya penghalang UI lokal, **bukan autentikasi server**. Siapa pun yang membuka halaman ini dapat melihat dan mengubah kode serta data lokalnya sendiri. Status admin dan status masuk hanya berlaku di perangkat dan browser yang dipakai. Keduanya tidak memberi hak akses nyata, tidak terverifikasi server, dan tidak berlaku di perangkat lain.

### Publish ke semua pengunjung

1. Ubah data di admin.
2. Export JSON.
3. Ganti `public/data/site-config.json`.
4. Commit dan deploy.

### Deploy GitHub Pages

Sumber **GitHub Actions**: `.github/workflows/deploy.yml`. Workflow menjalankan `npm ci`, `npm test`, `npm run build`, upload `./dist`, lalu `actions/deploy-pages`.

- `astro.config.mjs`: `output: 'static'`, `site`, dan `base` untuk project page.
- Deploy isi `dist/` ke GitHub Pages (Actions atau branch `gh-pages`).
- Jika nama repo berubah, update `site` dan `base` di `astro.config.mjs`.
- Situs: `https://frzz969.github.io/pmr-wira-skansa/`.

## Keterbatasan

- Tidak ada akun, login server, atau pembatasan akses nyata. `/login/` hanya penghalang UI lokal.
- PIN dan status masuk bisa dibaca, diubah, atau dihapus oleh pemakai perangkat.
- Status admin tidak dikirim ke server dan tidak melindungi data apa pun.
- Data lokal tiap browser berbeda dan tidak tersinkron.
- Audit log lokal bisa dihapus atau dipalsukan oleh pemakai perangkat.
- Jangan simpan data sensitif di config karena file JSON ikut ter-publish.

## Author

**Faras Fadhil Firdaus**

- GitHub: [@frzz969](https://github.com/frzz969)
- Portfolio: <https://frzz969.github.io/portofolio-faraz/>
