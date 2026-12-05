# PMR Wira SKANSA — Agent Contract

Static Astro site for PMR Wira SMK Negeri 1 Sukoharjo. No backend. GitHub Pages target.

Read this file before any task in this repo. Then inspect the actual code and rendered pages.

## Decision priority

When sources conflict, use this order:

1. User's latest explicit decision.
2. Hard constraints in this file.
3. Master visual/motion spec and responsive spec supplied by user.
4. Existing code and rendered identity.

Current user decision: stay static. No Supabase, no server, no backend. Admin is client-side with honest limits. The master spec's backend/auth sections are direction only, not active scope. Full latest task and creative direction: `todo.md`; raw verbatim source: `todo.original.md`. Creative direction: Expressive Editorial × Cinematic Announcement × Playful Swiss Design; admin: Modern Editorial Administration × Functional Swiss Design. Anti-boxy expressive type and organic composition; no uniform card grids.

## First move

Audit before edit. Identify the exact file scope, existing tokens, routes, data, and assets. For UI or responsive work, inspect rendered pages, not only source.

Do not rebuild the site. Do not remove routes, content, or features. Do not replace real content with placeholders. Do not fabricate statistics, photos, testimonials, or participant records.

## Skills

Load the matching skill before acting. If a listed skill is unavailable, state it in the handoff and proceed with the nearest installed skill.

- UI, layout, color, type, component, responsive, a11y: `ui-ux-pro-max`, `ui-styling`, `web-design-guidelines`, `antislop`, `antislop-ui`, `antislop-human`, `antislop-layoutmobile`.
- Motion and animation: `animate`, `choreograph`, `animation-performance`, `find-animation-opportunities`, `remove-animations`.
- Prose, copy, README, docs, comments: `antislop-copywriting`, `writing-guidelines`, `writing-for-agents`, `antislop-code`.
- Debugging and verification: `systematic-debugging`, `verification-before-completion`.
- Multi-file mechanical edits: `fixer`. Small bounded edit: `cavecrew-builder`.

## Hard constraints

- Keep Astro `output: 'static'`. Keep GitHub Pages deploy working. Keep `package.json` scripts (`dev`, `build`, `preview`, `test`).
- No React, Next.js, Supabase, server, or new dependency without explicit user approval. GSAP only if a complex timeline truly needs it.
- Keep all 47 participant entries in `public/data/site-config.json` unchanged. Lookup key stays `Nama|Kelas`. Status values stay `Lolos` and `Tidak Lolos`.
- Existing colors are the single source of truth. Reuse tokens. Derive variants only for state or WCAG contrast. No new palette, logo, or brand identity.
- Admin stays client-side: `localStorage`, export/import JSON, preview. Say plainly that it is per-browser and not server security. No hardcoded client-side PIN claimed as real auth.
- Route `/login/` is a local PIN gate. Session state lives in `localStorage`; logout clears it. Do not describe it as server authentication or access control. Do not store participant data in auth state.
- Public config JSON is public by design. Never describe it as protected private data.
- Keep status meaning: pass = green/blue tone, fail = red, not-found/error = neutral. Add text or label; never color alone.
- Preserve `prefers-reduced-motion`. Content must remain visible if JavaScript fails.

## Design contract

Direction: Expressive Editorial × Cinematic Announcement × Playful Swiss Design. Strong hierarchy, true desktop composition, asymmetric organic composition with full-bleed sections where content calls for it, intentional negative space, documentary photography, restrained purposeful motion. Keep roughly 70% editorial / 20% playful details / 10% cinematic motion. Announcement success/rejected share one system with distinct emotional art direction. Admin stays calm, efficient, premium; no extra playfulness. Avoid generic aligned SaaS card grids, dashboard slop, glassmorphism, glow, random gradients, fake illustrations, and decorative loops.

Type: Bricolage Grotesque for display/headings/nav, Baloo 2 for accents and big numbers only, Plus Jakarta Sans for body/UI and metadata (uppercase + letter-spacing). Use fluid `clamp()` with independently tuned mobile scale.

Motion: use a small set of repeated patterns. CSS for simple motion, Intersection Observer for viewport triggers, GSAP only for genuinely complex timelines. Prefer `transform` and `opacity`. No scroll hijacking, heavy filters, or continuous animation loops.

Responsive contract: audit and fix layout, not just add media queries. Test all routes at 320, 360, 375, 390, 414, 480, 768, 820, 1024, 1280, 1440, 1920 px, portrait and landscape. Check overflow, overlap, clipped text, tap targets (~44 x 44 px), nav open/close, modal and dropdown bounds, image distortion, form comfort, and scroll-trigger visibility. Fix shared layout patterns in the system, not stacked overrides.

## File map

- `astro.config.mjs` — static output, `site`, `base` for GitHub Pages.
- `src/pages/index.astro` — home.
- `src/pages/rekrutmen.astro` — recruitment.
- `src/pages/cek-hasil.astro` — result lookup.
- `src/pages/informasi.astro` — FAQ and contact.
- `src/pages/diterima.astro` — accepted participant welcome.
- `src/pages/login.astro` — route `/login/`, local PIN gate for admin.
- `src/pages/admin.astro` — local admin UI, reached after local login.
- `src/layouts/BaseLayout.astro` — shared head, fonts, shell.
- `src/components/Nav.astro`, `src/components/Footer.astro` — shared chrome.
- `src/styles/global.css` — tokens, type, grid, components, motion, responsive rules.
- `src/lib/participants.ts` — pure helpers: lookup, publish state, FAQ filter, CSV parse.
- `src/scripts/*.ts` — page logic and admin logic.
- `tests/*.ts` — Vitest checks.
- `public/data/site-config.json` — published participants/config.
- `README.md` — commands and static/client-side limitations.
- `todo.md` — structured working checklist + complete original request verbatim.
- `todo.original.md` — raw verbatim backup of the complete original request.

## Parallel work rules

Assign disjoint write scopes. Before dispatch, name the exact files each writer may edit. Forbid all other files in the prompt.

Common safe lanes:

- Design system: `src/styles/global.css`, `src/layouts/BaseLayout.astro`.
- Page structure: `src/pages/*.astro`, `src/components/*.astro`.
- Logic and tests: `src/scripts/*.ts`, `src/lib/*.ts`, `tests/*`, `README.md`.

If a page needs inline JS because its lane cannot edit `src/scripts/*`, note it in the handoff. At reconciliation, check for duplicate listeners and competing render/filter/state logic. Keep one active path per behavior.

Never let two writers edit the same file in one batch. Reconcile all writers at the settled state, then run final checks.

## Workflow

1. Audit repo, code, data, assets, routes, and rendered pages.
2. State the exact file scope and completion criteria.
3. Change one bounded scope at a time.
4. Run focused checks for that scope. Do not run the whole suite for every small edit.
5. Reconcile all writers once at the settled state.
6. Run final `npm run test` and `npm run build`.
7. Inspect rendered output at desktop and mobile widths.
8. Report exact commands, exit status, and evidence. Never claim untested work is done.

## Definition of done

Done means: relevant skills loaded or gap reported; tests pass; build passes; all six routes render; mobile and desktop checked; no horizontal overflow; no new palette; data unchanged; static deploy intact; admin limits stated honestly; exact commands and exit statuses recorded.
