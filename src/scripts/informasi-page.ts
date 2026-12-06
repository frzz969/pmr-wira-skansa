import type { SiteConfig } from './main';
import { syncReveal } from './main';
import { translate } from './i18n';

export type FaqItem = { q: string; a: string };
export type FaqCategory = 'semua' | 'hasil' | 'data' | 'lolos' | 'privasi';

export const FAQ_CATEGORIES: FaqCategory[] = ['semua', 'hasil', 'data', 'lolos', 'privasi'];

const CATEGORY_PATTERNS: Record<Exclude<FaqCategory, 'semua'>, RegExp> = {
  hasil: /cek hasil|hasil seleksi|status|pengumuman|lolos/i,
  data: /nama|kelas|data|koreksi|pendaftaran|spasi|ejaan/i,
  lolos: /lolos|orientasi|pertemuan|anggotanya|selamat/i,
  privasi: /rahasia|privasi|statis|data tersimpan|kebutuhan pengumuman/i,
};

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

export function matchesFaqCategory(item: FaqItem, category: FaqCategory): boolean {
  if (category === 'semua') return true;
  return categorizeFaq(item).includes(category);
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
    return { q, a };
  }).filter((item) => item.q || item.a);
}

function syncAccordion(list: HTMLElement): void {
  list.querySelectorAll<HTMLDetailsElement>('.faq-item').forEach((item) => {
    item.querySelector('summary')?.setAttribute('aria-expanded', String(item.open));
  });
}

function renderList(list: HTMLElement, items: FaqItem[]): void {
  list.innerHTML = items.map((item) => (
    '<details class="faq-item" data-reveal>'
    + '<summary>' + escapeHtml(item.q) + '</summary>'
    + '<div class="faq-answer">' + escapeHtml(item.a) + '</div>'
    + '</details>'
  )).join('');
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
        const show = filterFaqItems([{ q, a }], state.category, state.query).length > 0;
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

    const note = document.getElementById('correctionNote');
    if (config.correctionNote && note) note.textContent = config.correctionNote;
    const c = config.contact || {};
    const school = document.getElementById('contactSchool');
    if ((c.school || (config.site && config.site.school)) && school) school.textContent = c.school || config.site?.school || '';
    if (c.instagram) {
      const ig = document.getElementById('contactInstagram') as HTMLAnchorElement | null;
      if (ig) {
        const label = document.createElement('span');
        label.textContent = c.instagram;
        ig.replaceChildren(label);
        ig.href = c.instagramUrl || ('https://instagram.com/' + c.instagram.replace('@', ''));
      }
    }
    if (c.tiktok) {
      const tk = document.getElementById('contactTiktok') as HTMLAnchorElement | null;
      if (tk) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M16.7 2c-.2 2.5-1.6 4-4 4.1v2.6c1.5.1 2.9-.4 4-1.2v5.6c0 4.3-3.1 7.3-7.3 7.3-3.7 0-6.6-2.8-6.6-6.4 0-3.7 3-6.4 6.7-6.4.4 0 .8 0 1.2.1v2.8c-.4-.1-.8-.2-1.2-.2-2.1 0-3.7 1.6-3.7 3.7s1.6 3.7 3.7 3.7c2.2 0 3.8-1.7 3.8-4V2h3.4z');
        svg.appendChild(path);
        const label = document.createElement('span');
        label.textContent = c.tiktok;
        tk.replaceChildren(svg, label);
        tk.href = c.tiktokUrl || ('https://www.tiktok.com/' + c.tiktok.replace('@', ''));
      }
    }
    const email = document.getElementById('contactEmail');
    const emailFallback = document.getElementById('contactEmailFallback');
    if (c.email && email) { email.textContent = c.email; email.hidden = false; if (emailFallback) emailFallback.hidden = true; }
    const addr = document.getElementById('contactAddress');
    if (c.address && addr) addr.textContent = c.address;
  } catch (e) {
    console.warn('Konten informasi memakai data bawaan.', e);
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { void init(); }, { once: true });
  else void init();
}
