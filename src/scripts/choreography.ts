/**
 * choreography.ts — shared cinematic scroll choreography.
 *
 * Design contract (see AGENTS.md):
 *  - Motion is CSS `transform` + `opacity` only; triggered once via
 *    IntersectionObserver; no scroll hijacking, no loops, no JS animation
 *    frames, no filters.
 *  - Reduced motion (`prefers-reduced-motion: reduce`): no-op. The
 *    `html.choreo` class is never added, so hidden states never apply.
 *  - Content visible without JavaScript: hidden initial state exists only
 *    under `html.choreo`, which only this module adds. No JS / failed JS /
 *    no IntersectionObserver => everything stays visible.
 *  - Admin (`body[data-translate="off"]`) is a separate premium
 *    administrative interface: choreography does not run there.
 *  - Complements, never duplicates, the `[data-reveal]` system in
 *    `scripts/main.ts`: elements inside (or matching) `[data-reveal]`
 *    are skipped, and `html.choreo` styling only targets `[data-choreo]`.
 *
 * Hooks (markup, no rebuild):
 *  - `data-choreo`               reveal once on viewport entry (rise+fade)
 *  - `data-choreo-group`         reveal direct children with non-uniform
 *                                stagger (choreograph: reading order,
 *                                shrinking gaps, never mechanical uniform)
 *  - `--choreo-delay`            per-element override (set by group logic;
 *                                authors may set inline, wins)
 *  - `data-choreo-y`             per-element rise distance (px), default 16
 *  - `.bc-breadcrumb` / `.ux-breadcrumb`  auto-enrolled (shared chrome)
 *
 * Choreography roles (see `choreograph` skill): one entrance per
 * container; lead first; support follows with shorter, smaller motion;
 * decoration static. No replay; everything interactive immediately.
 */

const ROOT_FLAG = 'choreo';
const VISIBLE = 'is-choreo-visible';
const ATTR = 'data-choreo';
const GROUP_ATTR = 'data-choreo-group';
const SKIP_SELECTOR = '[data-reveal], .no-choreo';

/* Non-uniform stagger: reading order, shrinking gaps, capped total.
   First item leads; later items follow closer. Never a flat metronome. */
const STAGGER_STEP_MS = 70;
const STAGGER_DECAY = 0.82;
const STAGGER_MAX_MS = 420;
const STAGGER_CAP_ITEMS = 8;

const BREADCRUMB_SELECTOR = '.bc-breadcrumb, .ux-breadcrumb';

let observer: IntersectionObserver | null = null;
let reducedMotionQuery: MediaQueryList | null = null;

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isAdminSurface(): boolean {
  return document.body?.dataset.translate === 'off';
}

function reveal(el: Element): void {
  el.classList.add(VISIBLE);
  observer?.unobserve(el);
}

function staggerDelay(index: number): number {
  // First item leads with no delay; subsequent items follow with
  // shrinking gaps so the group reads as one wave, not a queue.
  if (index <= 0) return 0;
  const cappedIndex = Math.min(index, STAGGER_CAP_ITEMS);
  let delay = 0;
  let step = STAGGER_STEP_MS;
  for (let i = 1; i <= cappedIndex; i += 1) {
    delay += step;
    step *= STAGGER_DECAY;
  }
  return Math.round(Math.min(delay, STAGGER_MAX_MS));
}

function observe(el: HTMLElement): void {
  // Never double-animate with the shared [data-reveal] system.
  if (el.matches('[data-reveal]') || el.closest('[data-reveal]')) return;
  if (el.matches('.no-choreo')) return;

  const y = el.getAttribute('data-choreo-y');
  if (y && Number.isFinite(Number(y))) {
    el.style.setProperty('--choreo-y', `${Number(y)}px`);
  }
  observer?.observe(el);
}

function enroll(el: HTMLElement): void {
  if (el.matches(SKIP_SELECTOR)) return;
  if (el.hasAttribute(ATTR)) return;
  el.setAttribute(ATTR, '');
  observe(el);
}

function enrollGroup(group: HTMLElement): void {
  const children = Array.from(group.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  );
  children.forEach((child, index) => {
    if (child.matches('[data-reveal]')) return;
    // Respect authored per-item delay.
    const authoredDelay = child.style.getPropertyValue('--choreo-delay');
    if (!child.hasAttribute(ATTR)) child.setAttribute(ATTR, '');
    if (!authoredDelay) {
      child.style.setProperty('--choreo-delay', `${staggerDelay(index)}ms`);
    }
    observe(child);
  });
}

function revealEverything(): void {
  document
    .querySelectorAll<HTMLElement>(`[${ATTR}]`)
    .forEach((el) => el.classList.add(VISIBLE));
  observer?.disconnect();
  observer = null;
}

function setup(): void {
  if (isAdminSurface()) return;
  if (prefersReducedMotion()) return;
  if (!('IntersectionObserver' in window)) return;

  const root = document.documentElement;
  root.classList.add(ROOT_FLAG);

  observer = new IntersectionObserver(
    (entries) => {
      // Order within a frame by document order so staggered groups
      // fire coherently; one callback per entry, no re-trigger.
      const visible = entries
        .filter((entry) => entry.isIntersecting || entry.intersectionRatio > 0)
        .sort((a, b) =>
          a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
        );
      visible.forEach((entry) => reveal(entry.target));
    },
    {
      rootMargin: '0px 0px -8% 0px',
      threshold: 0.06,
    },
  );

  // Shared chrome rendered by BaseLayout / Nav / Footer.
  document
    .querySelectorAll<HTMLElement>(BREADCRUMB_SELECTOR)
    .forEach((el) => enroll(el));

  // Explicit opt-ins in markup.
  document.querySelectorAll<HTMLElement>(`[${ATTR}]`).forEach((el) => observe(el));

  // Groups.
  document.querySelectorAll<HTMLElement>(`[${GROUP_ATTR}]`).forEach((group) => {
    enrollGroup(group);
  });
}

function onMotionPreferenceChange(event: MediaQueryListEvent): void {
  if (event.matches) {
    // User switched to reduced motion: collapse choreography, show all.
    document.documentElement.classList.remove(ROOT_FLAG);
    revealEverything();
  }
}

function init(): void {
  try {
    setup();
    if (typeof window.matchMedia === 'function') {
      reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotionQuery.addEventListener?.('change', onMotionPreferenceChange);
    }
  } catch {
    // Any failure: never leave content hidden.
    document.documentElement.classList.remove(ROOT_FLAG);
    revealEverything();
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
}

export {};
