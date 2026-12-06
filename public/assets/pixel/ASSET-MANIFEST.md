# Pixel Asset Manifest

Handmade pixel-art SVG family for PMR Wira SKANSA. All assets are **original, no external source, no attribution required, license CC0**.

## Family conventions

- **Grid:** 32x32 or 16x16. One SVG `<rect>` per pixel run; `viewBox` matches grid size. Integer coordinates only, no antialiasing.
- **Crisp rendering:** `shape-rendering="crispEdges"`. No filters, no gradients, no blur, no rounded corners. Scale in whole-pixel steps to keep edges sharp.
- **Consistent outline:** 1px ink `#292B30` outline on every form. Inner detail lines reuse ink. No asset is filled edge-to-edge.
- **Consistent shading:** single top-left light source. Highlight `#F0C8C8`, base `#C92F3A`, shadow `#762B36`. Shadow always sits bottom-right; highlight top-left. Flat ink shapes stay flat.
- **Palette (PMR):** ink `#292B30`, red shadow `#762B36`, red `#C92F3A`, red highlight `#F0C8C8`, paper `#F8F5EF`, panel `#E9E5DD`. Limited red ramp only. `accepted-green` `#3F7D4E` reserved for success states only; **not used in this family**.
- **No official Palang Merah / Red Cross emblem.** No red cross mark. Existing `public/assets/brand/cross.svg` is used as-is and is not touched. No recreated, restyled, or pixel re-traced copy of any protected emblem.
- **No emoji.** Pure SVG. Transparent background. `role="img"` + `<title>`.
- **Motion:** none. Static art. Safe under `prefers-reduced-motion`.

## Assets

Each entry: file, purpose. All: original, no external source, no attribution required, license CC0.

| File | Purpose | Original | License |
|------|---------|----------|---------|
| `flower-red.svg` | Small red bloom accent for section corners, margins, and decorative breaks. | original, no external source, no attribution required | CC0 |
| `flower-small.svg` | Compact flower for tight spaces, list markers, and dense accents. | original, no external source, no attribution required | CC0 |
| `leaf.svg` | Foliage accent and growth marker; pairs with flowers and plants. | original, no external source, no attribution required | CC0 |
| `potted-plant.svg` | Friendly potted plant for empty states, welcome areas, and calm sections. Pot is PMR red; leaves use the red ramp (no green). | original, no external source, no attribution required | CC0 |
| `mushroom.svg` | Whimsical accent for playful Swiss detail; red cap, cream stem. | original, no external source, no attribution required | CC0 |
| `grass.svg` | Ground texture and base tuft; warm ink/panel palette (no green, palette-restricted). | original, no external source, no attribution required | CC0 |
| `p3k-box.svg` | P3K first-aid kit icon for first-aid content. No Red Cross emblem; red lid + cream box + red marker block only. | original, no external source, no attribution required | CC0 |
| `bandage.svg` | Bandage icon for first-aid and care details; cream strip with pad. | original, no external source, no attribution required | CC0 |
| `medical-bag.svg` | Medical / volunteer kit icon; no Red Cross emblem. | original, no external source, no attribution required | CC0 |
| `clipboard.svg` | Clipboard icon for checklists, rosters, tasks, and notes. | original, no external source, no attribution required | CC0 |
| `pixel-heart.svg` | Care, thanks, community, and favorite marker; PMR red pixel heart. | original, no external source, no attribution required | CC0 |
| `pixel-star.svg` | Highlight, starred item, and award marker; red ramp pixel star (not green). | original, no external source, no attribution required | CC0 |
| `pixel-sparkle.svg` | Success / new highlight accent; red-cream pixel sparkle. | original, no external source, no attribution required | CC0 |
| `cloud.svg` | Atmospheric fill and soft background mark; cream cloud, ink edge, panel shadow. | original, no external source, no attribution required | CC0 |
| `speech-bubble.svg` | Chat, quote, and announcement marker; cream bubble with tail. | original, no external source, no attribution required | CC0 |
| `retro-computer.svg` | Tech and digital-tools icon; retro CRT monitor, dark screen, ink base. | original, no external source, no attribution required | CC0 |
| `keyboard.svg` | Input, typing, and admin tooling icon; retro keyboard. | original, no external source, no attribution required | CC0 |
| `floppy-disk.svg` | Save, storage, and retro accent; 3.5in disk. | original, no external source, no attribution required | CC0 |
| `volunteer-mascot.svg` | Original chibi volunteer mascot for volunteer CTAs; PMR red shirt, no Red Cross emblem. | original, no external source, no attribution required | CC0 |
| `mascot-helper.svg` | Original helper mascot holding a clipboard for guidance and support; distinct from `volunteer-mascot`. | original, no external source, no attribution required | CC0 |
| `retro-window-frame.svg` | Retro window chrome framing real content; title bar + body. Not a fake terminal. | original, no external source, no attribution required | CC0 |
| `pixel-divider.svg` | Section divider rule with pixel diamond ornament; PMR red rule on ink. | original, no external source, no attribution required | CC0 |

## Counts

22 SVG assets + this manifest. No placeholder, no external source, no attribution required, license CC0 for every asset.
