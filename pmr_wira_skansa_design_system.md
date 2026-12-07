---
name: "PMR Wira Skansa — Retro Pixel-Art Design System"
description: "Sistem desain retro pixel-art bernuansa merah PMR untuk website resmi PMR Wira Skansa, merekonstruksi komposisi taman digital bergaya 8-bit/16-bit dengan identitas kemanusiaan."
---

## Overview

PMR Wira Skansa mengadopsi gaya **Retro Pixel-Art Garden** yang hangat, ramah, dan penuh karakter nostalgia 8-bit/16-bit. Desain ini mempertahankan struktur editorial asimetris, bilah sisi vertikal ikonik, jendela desktop klasik, dan ornamen botani pixel-art, lalu mentransformasikan seluruh palet warnanya menjadi identitas **Merah PMR** yang tegas namun tetap ringan dan mudah dibaca di desktop, tablet, maupun mobile.

## Colors

Palet ini memetakan nuansa biru retro referensi ke keluarga warna Merah PMR yang kohesif: **Warm Ivory** sebagai kanvas utama yang nyaman di mata, **PMR Red** sebagai identitas aksi utama, **Deep Burgundy** untuk garis tepi pixel yang tajam serta judul berkarakter, dan **Pale Rose** serta **Dusty Rose** untuk permukaan kartu, jendela retro, dan aksen lembut.

```yaml
colors:
  pmr-red: "#C92F3A"
  deep-burgundy: "#762B36"
  dusty-rose: "#E8A1A5"
  pale-rose: "#F3DADA"
  warm-ivory: "#F8F5EF"
  dark-ink: "#292B30"
  surface-card: "#FEFCF9"
  on-surface-card: "#292B30"
  muted: "#5A403F"
  success: "#2E6F40"
  on-success: "#FFFFFF"
  accepted-blue: "#0F4C81"
  accepted-blue-soft: "#D6E8F8"
  accepted-blue-ink: "#0A2E52"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  light:
    primary: "#C92F3A"
    on-primary: "#FFFFFF"
    secondary: "#762B36"
    on-secondary: "#FFFFFF"
    tertiary: "#E8A1A5"
    on-tertiary: "#762B36"
    surface: "#F8F5EF"
    on-surface: "#292B30"
    surface-container: "#F3DADA"
    on-surface-container: "#762B36"
    outline: "#762B36"
```

## Typography

Sistem tipografi dibatasi pada **tiga keluarga Google Fonts** yang saling melengkapi:
- **Pixelify Sans** untuk judul utama (display & headline) agar mempertahankan karakter blok pixel yang tegas namun tetap bersih.
- **Silkscreen** untuk navigasi, label tombol, badge, dan metadata retro.
- **DM Sans** untuk seluruh teks paragraf dan informasi detail agar nyaman dibaca di layar kecil maupun besar.

```yaml
typography:
  display-lg:
    fontFamily: "Pixelify Sans"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 60px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Pixelify Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Pixelify Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Pixelify Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Pixelify Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: 0px
  title-md:
    fontFamily: "Silkscreen"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0.25px
  body-lg:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Silkscreen"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.5px
  label-sm:
    fontFamily: "Silkscreen"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.5px
```

## Layout & Spacing

Tata letak menggunakan **Fixed-Max-Width Grid** (`1200px` pada desktop) dengan bilah sisi vertikal (`76px`) di sisi kiri pada layar desktop yang bertransformasi menjadi bilah navigasi atas yang ringkas pada tablet dan mobile. Skala jarak berbasis kelipatan `4px` / `8px` menjaga ritme visual yang rapi antar seksi.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Desain bersifat datar dan taktil tanpa efek kabur (*glassmorphism*) atau bayangan lembut. Kedalaman dibangun melalui:
- Garis tepi solid `2px` berwarna **Deep Burgundy** (`#762B36`).
- Bayangan keras bergaya retro (`4px 4px 0 #762B36`) pada tombol utama, jendela aplikasi retro, dan kartu pengumuman resmi.
- Pemisahan area menggunakan warna permukaan **Warm Ivory** (`#F8F5EF`), **Surface Card** (`#FEFCF9`), dan **Pale Rose** (`#F3DADA`).

## Shapes

Sudut elemen menjaga nuansa pixel-art yang tegas dengan radius minimal (`4px` hingga `8px`) untuk kartu dan tombol, serta `9999px` hanya untuk indikator status bulat kecil.

```yaml
rounded:
  none: 0px
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Gerakan bersifat ringan, cepat, dan menghormati `prefers-reduced-motion`. Tombol memberikan umpan balik tekan taktil (`translate(2px, 2px)`), ticker pengumuman berjalan halus secara horizontal, dan ornamen pixel kecil mengambang perlahan tanpa mengganggu keterbacaan.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  marquee-loop:
    duration: 24000ms
    delay: 0ms
    timingFunction: linear
```

## Voice & Content Strategy

- **Nada bicara:** Ramah, bersahabat, sigap, dan humanis. Menggunakan bahasa Indonesia yang hangat untuk calon anggota muda SMA/SMK.
- **Kapitalisasi:** Judul utama dan label navigasi/badge menggunakan huruf kapital bergaya retro (`BERANDA`, `REKRUTMEN`, `CEK HASIL`), sedangkan deskripsi menggunakan *sentence case* yang mudah dipindai.
- **Label aksi:** Menggunakan kata kerja jelas seperti `DAFTAR SEKARANG`, `CEK HASIL`, `LIHAT INFORMASI`.
- **Integritas data:** Tidak mengarang data peserta atau tanggal resmi; gunakan penanda yang jelas bila jadwal belum ditetapkan.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
