import type { SiteConfig } from './main';
import { syncReveal } from './main';
import { translate } from './i18n';

export type FaqItem = { q: string; a: string; category?: string };
export type FaqCategory = 'semua' | 'rekrutmen' | 'hasil' | 'keanggotaan' | 'data' | 'privasi';

export const FAQ_CATEGORIES: FaqCategory[] = ['semua', 'rekrutmen', 'hasil', 'keanggotaan', 'data', 'privasi'];

const CATEGORY_PATTERNS: Record<Exclude<FaqCategory, 'semua'>, RegExp> = {
  rekrutmen: /rekrutmen|mendaftar|pendaftaran|syarat|calon anggota|daftar/i,
  hasil: /cek hasil|hasil seleksi|status|pengumuman|lolos|seleksi/i,
  keanggotaan: /orientasi|anggota|latihan|kegiatan|jadwal|organisasi/i,
  data: /nama|kelas|data|koreksi|spasi|ejaan|salah/i,
  privasi: /rahasia|privasi|statis|tersimpan|pribadi/i,
};

/* Legacy category keys kept as aliases so old shared links keep working. */
const LEGACY_CATEGORY: Record<string, FaqCategory> = { lolos: 'keanggotaan' };

export function normalizeFaqQuery(value: string): string {
  return value.toLocaleLowerCase('id-ID').trim().replace(/\s+/g, ' ');
}

export function categorizeFaq(item: FaqItem): FaqCategory[] {
  const text = `${item.q} ${item.a}`;
  const out: FaqCategory[] = [];
  (Object.keys(CATEGORY_PATTERNS) as Array<Exclude<FaqCategory, 'semua'>>).forEach((key) => {
    if (CATEGORY_PATTERNS[key].test(text)) out.push(key);
  });
  return out;
}

function explicitCategory(item: FaqItem): FaqCategory | null {
  if (typeof item.category !== 'string') return null;
  const key = item.category.trim().toLocaleLowerCase('id-ID');
  return FAQ_CATEGORIES.includes(key as FaqCategory) ? (key as FaqCategory) : null;
}

export function matchesFaqCategory(item: FaqItem, category: FaqCategory): boolean {
  const requested = LEGACY_CATEGORY[category as string] ?? category;
  if (requested === 'semua') return true;
  const explicit = explicitCategory(item);
  if (explicit) return explicit === requested;
  return categorizeFaq(item).includes(requested);
}

export function filterFaqItems(
  items: FaqItem[] | undefined,
  category: FaqCategory,
  query: string,
): FaqItem[] {
  const list = Array.isArray(items) ? items : [];
  const q = normalizeFaqQuery(query);
  return list.filter((item) => {
    if (!matchesFaqCategory(item, category)) return false;
    if (!q) return true;
    const hay = normalizeFaqQuery(`${item.q} ${item.a}`);
    return hay.includes(q);
  });
}

export function resolveFaqCategory(value: string | null | undefined): FaqCategory {
  return FAQ_CATEGORIES.includes(value as FaqCategory) ? (value as FaqCategory) : 'semua';
}

export function readFaqStateFromUrl(search: string): { q: string; category: FaqCategory } {
  const params = new URLSearchParams(search);
  return {
    q: params.get('q') ?? '',
    category: resolveFaqCategory(params.get('kategori')),
  };
}

export function buildFaqSearch(search: string, state: { q: string; category: FaqCategory }): string {
  const params = new URLSearchParams(search);
  const q = state.q.trim();
  if (q) params.set('q', q);
  else params.delete('q');
  if (state.category && state.category !== 'semua') params.set('kategori', state.category);
  else params.delete('kategori');
  const next = params.toString();
  return next ? `?${next}` : '';
}

type FaqState = { data: FaqItem[]; category: FaqCategory; query: string };

function escapeHtml(text: unknown): string {
  if (typeof window !== 'undefined' && window.PMR?.escapeHTML) return window.PMR.escapeHTML(text);
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readFallbackFaq(list: HTMLElement): FaqItem[] {
  return Array.from(list.querySelectorAll<HTMLElement>('.faq-item')).map((item) => {
    const q = item.querySelector('summary')?.textContent?.trim() || '';
    const a = item.querySelector('.faq-answer')?.textContent?.trim() || '';
    const category = item.dataset.category?.trim() || undefined;
    return { q, a, category };
  }).filter((item) => item.q || item.a);
}

function syncAccordion(list: HTMLElement): void {
  list.querySelectorAll<HTMLDetailsElement>('.faq-item').forEach((item) => {
    item.querySelector('summary')?.setAttribute('aria-expanded', String(item.open));
  });
}

function renderList(list: HTMLElement, items: FaqItem[]): void {
  list.innerHTML = items.map((item) => (
    '<details class="faq-item" data-reveal'
    + (item.category ? ` data-category="${escapeHtml(item.category)}"` : '')
    + '>'
    + '<summary>' + escapeHtml(item.q) + '</summary>'
    + '<div class="faq-answer">' + escapeHtml(item.a) + '</div>'
    + '</details>'
  )).join('');
}

function isRealEmail(value: string | undefined): value is string {
  if (!value) return false;
  const email = value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  if (/@example\.(com|org|net)$/i.test(email)) return false;
  return !/placeholder|contoh|email-anda/i.test(email);
}

async function init(): Promise<void> {
  const list = document.getElementById('faqList') as HTMLElement | null;
  const search = document.getElementById('faqSearch') as HTMLInputElement | null;
  const count = document.getElementById('faqCount') as HTMLElement | null;
  const empty = document.getElementById('faqEmpty') as HTMLElement | null;
  const reset = document.getElementById('faqReset') as HTMLButtonElement | null;
  const chips = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ux-category]'));
  if (!list || list.dataset.faqReady === 'true') return;
  list.dataset.faqReady = 'true';

  const urlState = readFaqStateFromUrl(window.location.search);
  const state: FaqState = {
    data: readFallbackFaq(list),
    category: urlState.category,
    query: urlState.q,
  };

  if (search) search.value = state.query;
  chips.forEach((chip) => {
    const on = resolveFaqCategory(chip.dataset.uxCategory) === state.category;
    chip.classList.toggle('is-active', on);
    chip.setAttribute('aria-pressed', String(on));
  });

  const apply = (syncUrl: boolean): void => {
    const filtered = filterFaqItems(state.data, state.category, state.query);
    const visibleSet = new Set(filtered);
    const items = Array.from(list.querySelectorAll<HTMLElement>('.faq-item'));
    let visible = 0;
    items.forEach((el, index) => {
      const source = state.data[index];
      const show = source ? visibleSet.has(source) : false;
      el.hidden = !show;
      if (show) visible += 1;
    });
    // If DOM/data out of sync, fall back to text-based match.
    if (items.length !== state.data.length) {
      visible = 0;
      items.forEach((el) => {
        const q = el.querySelector('summary')?.textContent || '';
        const a = el.querySelector('.faq-answer')?.textContent || '';
        const category = el.dataset.category;
        const show = filterFaqItems([{ q, a, category }], state.category, state.query).length > 0;
        el.hidden = !show;
        if (show) visible += 1;
      });
    }
    if (count) {
      const hasFilter = normalizeFaqQuery(state.query).length > 0 || state.category !== 'semua';
      count.textContent = hasFilter
        ? translate('info.countFiltered', { visible, total: state.data.length })
        : translate('info.countAll');
    }
    if (empty) empty.hidden = visible !== 0;
    syncAccordion(list);
    if (syncUrl) {
      const next = buildFaqSearch(window.location.search, { q: state.query, category: state.category });
      const url = window.location.pathname + next + window.location.hash;
      window.history.replaceState(null, '', url);
    }
  };

  const rerender = (syncUrl: boolean): void => {
    renderList(list, state.data);
    syncReveal(list);
    apply(syncUrl);
  };

  search?.addEventListener('input', () => {
    state.query = search.value;
    apply(true);
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.category = resolveFaqCategory(chip.dataset.uxCategory);
      chips.forEach((c) => {
        const on = resolveFaqCategory(c.dataset.uxCategory) === state.category;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', String(on));
      });
      apply(true);
    });
  });

  reset?.addEventListener('click', () => {
    state.query = '';
    state.category = 'semua';
    if (search) search.value = '';
    chips.forEach((c) => {
      const on = resolveFaqCategory(c.dataset.uxCategory) === 'semua';
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', String(on));
    });
    apply(true);
    search?.focus();
  });

  list.addEventListener('toggle', (event) => {
    const target = event.target as HTMLElement | null;
    if (target?.classList.contains('faq-item')) {
      target.querySelector('summary')?.setAttribute('aria-expanded', String((target as HTMLDetailsElement).open));
    }
  });

  // Initial derived render from fallback DOM + URL state.
  apply(true);

  document.addEventListener('pmr:languagechange', () => apply(false));

  try {
    const started = Date.now();
    while (Date.now() - started < 3000 && !window.PMR?.getConfig) {
      await new Promise((r) => setTimeout(r, 30));
    }
    if (!window.PMR?.getConfig) throw new Error('PMR belum siap');
    const config = await window.PMR.getConfig() as SiteConfig;
    const faq = Array.isArray(config.faq)
      ? config.faq.filter((item): item is FaqItem => !!item && typeof item.q === 'string' && typeof item.a === 'string')
      : [];
    if (faq.length) {
      state.data = faq;
      rerender(true);
    }

    const c = config.contact || {};
    const school = document.getElementById('contactSchool');
    if ((c.school || (config.site && config.site.school)) && school) school.textContent = c.school || config.site?.school || '';

    if (c.instagram) {
      const ig = document.getElementById('contactInstagram') as HTMLAnchorElement | null;
      const label = document.getElementById('contactInstagramLabel');
      if (ig) {
        const text = label ?? document.createElement('span');
        text.textContent = c.instagram;
        if (!label) ig.replaceChildren(text);
        ig.href = c.instagramUrl || ('https://instagram.com/' + c.instagram.replace('@', ''));
      }
    }

    if (c.tiktok) {
      const tk = document.getElementById('contactTiktok') as HTMLAnchorElement | null;
      const label = document.getElementById('contactTiktokLabel');
      if (tk) {
        // Keep the icon at 16x16: never let the glyph grow with the row.
        const icon = tk.closest('.info-contact-row')?.querySelector('svg.info-contact-icon');
        if (icon) {
          icon.setAttribute('width', '16');
          icon.setAttribute('height', '16');
        }
        const text = label ?? document.createElement('span');
        text.textContent = c.tiktok;
        if (!label) tk.replaceChildren(text);
        tk.href = c.tiktokUrl || ('https://www.tiktok.com/' + c.tiktok.replace('@', ''));
      }
    }

    const emailRow = document.getElementById('contactEmailRow');
    const email = document.getElementById('contactEmail') as HTMLAnchorElement | null;
    if (isRealEmail(c.email) && emailRow && email) {
      email.textContent = c.email;
      email.href = 'mailto:' + c.email.trim();
      emailRow.hidden = false;
    } else if (emailRow) {
      emailRow.hidden = true;
    }
  } catch (e) {
    console.warn('Konten informasi memakai data bawaan.', e);
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { void init(); }, { once: true });
  else void init();
}
