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

> In THIS project those `@components/*.html` sticker sheets are source
> reference only and are NOT installed; the section above is copied from
> the Stitch source. Project-implemented equivalents (see Components
> available below) are `.badge`/`.badge-numeric`/`.badge-dot`,
> `.btn`/`.btn-primary`, `.card`, `.form-input`, and source type classes
> `.label-sm`/`.label-lg`/`.body-md`/`.body-lg`/`.headline-*`. Claims of
> `button-primary`, `button-icon`, `button-with-icon`, `card-elevated`,
> `card-action`, `card-interactive`, `card-interactive-2`,
> `input-field-text`, `input-field-icon`, `typography-*`, `.button-primary`
> refer to the uninstalled source sheets, not project CSS.

---

## Applied mapping in this project (PMR Wira SKANSA, Astro static)

This file is the canonical source copied from the Stitch export
(`pmr_wira_skansa_design_system.md`). It is applied by the design-system
lane only; pages, routes, content, participant data, admin, and login are
unchanged. No new dependency; framework stays Astro static with original
structure. Latest user decision (Stitch total redesign) wins; no uniform
hero / SNBP conflict override is applied.

Palette conflict resolution (honest): no hue is invented outside the
union of (original project tokens) + (Stitch source tokens). Existing
tokens are NOT removed or re-valued; Stitch source values are ADDED as
new tokens or additive aliases. Concretely `--accepted` stays #2E7D4F
with source `success` added as separate `--success` #2E6F40; `--surface`
stays #FFFDF8 with source `surface-card` added as `--surface-card`
#FEFCF9; `--ink-muted` stays #5f5a57 with source `muted` added as
separate `--muted` #5A403F. Source-specific tokens `dusty-rose`,
`accepted-blue*`, `error`, `on-error` are added. AGENTS "existing colors
single source of truth / no new palette" conflicts with user-latest
"keep Stitch source tokens"; resolution = additive only, originals kept,
no conflicting override. All added pairs verified WCAG AA
(contrast-check).

### Token mapping (source name to project CSS var in `src/styles/global.css`)

- `pmr-red` -> `--red` / `--pmr-red` (#C92F3A)
- `deep-burgundy` -> `--red-dark` / `--deep-burgundy` (#762B36)
- `dusty-rose` -> `--dusty-rose` (#E8A1A5)
- `pale-rose` -> `--red-soft` / `--pale-rose` (#F3DADA)
- `warm-ivory` -> `--bg` / `--warm-ivory` (#F8F5EF)
- `dark-ink` -> `--ink` / `--dark-ink` (#292B30)
- `surface-card` -> `--surface-card` (#FEFCF9); `--surface` unchanged (#FFFDF8)
- `on-surface-card` -> `--on-surface-card` (#292B30)
- `muted` -> `--muted` (#5A403F); `--ink-muted` unchanged (#5f5a57)
- `success` -> `--success` (#2E6F40); `--accepted` unchanged (#2E7D4F)
- `on-success` -> `--on-success` (#FFFFFF)
- `accepted-blue` -> `--accepted-blue` (#0F4C81)
- `accepted-blue-soft` -> `--accepted-blue-soft` (#D6E8F8)
- `accepted-blue-ink` -> `--accepted-blue-ink` (#0A2E52)
- `error` -> `--error` (#BA1A1A)
- `on-error` -> `--on-error` (#FFFFFF)
- `light-*` aliases -> `--light-*` mapped to existing identity colors
- `border`: 2px solid `--red-dark`; `--border-width` 2px; `--border-color`
- `shadow`: hard `4px 4px 0 #762B36` (`--pixel-shadow`), `2px 2px 0` (`--pixel-shadow-sm`); no blur, no glass
- `rounded`: `--radius-sm` 4px, `--radius` 4px, `--radius-md` 8px, `--radius-lg` 8px, `--radius-full` 9999px (status dots only)
- spacing: 4px/8px rhythm; `--gutter-xs/sm/md/lg/xl` 4/8/16/24/32; `--section` 48px; `--page-margin` 24px; `--container` 1200px
- Pass/fail meaning kept: pass green or accepted-blue tone, fail red, not-found/error neutral; never color alone.

### Type mapping (three families only, Google Fonts pipeline, no new dep)

- `Pixelify Sans` -> `--font-display` / `--font-headline` (display, headings, nav)
- `Silkscreen` -> `--font-title` / `--font-label` / `--font-accent` / `--font-mono` / `--font-retro` (nav labels, buttons, badges, metadata, big numbers; uppercase + letter-spacing per source label tokens)
- `DM Sans` -> `--font-body`
- Source sizes mapped to fluid `clamp()` bridging source mobile to desktop:
  display-lg 32->56px tracking -0.5px -> `--type-display` / `--type-hero`;
  headline-lg 28->36px tracking -0.25px -> `--type-page` / `--type-section`;
  headline-md 24px -> `--type-sub`; title-md Silkscreen 16px 0.25px; body-lg 16px/24; body-md 14px/22;
  label-lg Silkscreen 13px/18px 0.5px; label-sm Silkscreen 11px/16px 0.5px.
- Pixel fonts only on headings and labels, never long body text. Loaded in `BaseLayout.astro`.
- Only the three source families are loaded; any earlier extra families are not loaded, and legacy token names alias to Silkscreen.

### Motion mapping

- `state-change` 120ms ease-out -> `--t-state-change` / `--ease-state-change`
- `surface-enter` 240ms cubic-bezier(0.2, 0, 0, 1) -> `--t-surface-enter` / `--ease-surface-enter`; choreography reveal uses it (`--t-section-reveal` + `--ease-section-reveal`)
- `marquee-loop` 24000ms linear -> `--t-marquee-loop` + `.marquee` utility (pause on hover/focus, aria-hidden duplicate, hidden in print, OFF under reduced motion)
- Tactile press `translate(2px, 2px)` on pixel controls; `.pixel-press`; `.pixel-frame-stitch`
- `src/scripts/choreography.ts`: IntersectionObserver one-shot reveal, non-uniform 30-80ms stagger capped ~300ms, no replay, no scroll hijack, transform + opacity only
- `prefers-reduced-motion: reduce` collapses all motion; content visible without JS; print forces revealed states; reduced-motion + print + a11y retained.

### Layout mapping

- Keep Astro original structure, routes, Nav + Footer hooks, ids, `data-*`, i18n keys, `[data-reveal]` / `[data-choreo*]`, `.nav-links.show`, `#mainNav`, `#mobileMenuButton`, `#mainContent`, skip link, `<main>`, `<footer>`, print block.
- Source left vertical 76px sidebar is NOT applied: existing project ships a sticky top-bar Nav wired to `main.ts` mobile hook (`.nav-links.show`, breakpoint 980px, resize close at >900px) and shared breadcrumb chrome; converting to a body-level sidebar would require editing pages + `main.ts`, outside this lane. Top bar keeps source tokens/shape/motion.
- Fixed-max-width 1200px grid, `--gutter` 24px, safe-area insets, no horizontal overflow, 44px tap targets, focus-visible, `:hover/@media (hover:hover)`, no scroll hijack.
- Source asymmetric editorial composition + organic motifs already live in global.css; no uniform card grids added; no uniform hero SNBP override.

### Components available

- `Icon.astro` local SVG system (no CDN, no new dep): arrow-right, arrow-up-right, search, check, close, menu, cross, heart, kit, map-pin, calendar, shield, spark, mail, clock, instagram, tiktok; 24x24 currentColor, `aria-hidden`, informative `label`, `filled`.
- `.pixel-frame-stitch`, `.pixel-frame`, `.pixel-press`, `.surface-enter`, `.marquee`, `.num-display`, `.font-accent`, `.sticker`.
- Source type classes implemented in `global.css`: `.display-lg`, `.display-lg-mobile`, `.headline-lg`, `.headline-lg-mobile`, `.headline-md`, `.title-md`, `.body-lg`, `.body-md`, `.label-lg`, `.label-sm`, plus `.text-*` variants and `.font-display` / `.font-headline` / `.font-title` / `.font-label` / `.font-body`.
- Source component classes implemented: `.badge`, `.badge-numeric`, `.badge-dot`, `.btn`, `.btn-primary`, `.card`, `.form-input`. `.badge-dot` adds a shape marker; label text still required, never color alone.
- `.marquee` actual markup in `Nav.astro` (`.ux-announce`): `.marquee` + `.marquee-track` + duplicate `.marquee-dup[aria-hidden="true"]` + `.marquee-pause` button (`id="marqueePause"`, `aria-pressed`, Indonesian label, real handler in Nav inline script); infinite `pmrMarquee` 24s linear PAUSES on hover/focus AND explicit `.is-paused`, OFF under `prefers-reduced-motion`, duplicate hidden when not animating, print static + duplicate hidden. Not used for essential-only info.
- Missing in this lane (page lane / separate components needed): Stitch `components/*.html` sticker sheets (`badge`, `button`, `card`, `input-field`, `typography`) are source reference only, not installed; Material Symbols source icons are not ported; source 76px left sidebar not applied (see above); source base64 PNG art not migrated here.
