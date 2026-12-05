import {
  DEFAULT_LANG,
  normalizeLang,
  readStoredLang,
  storeLang,
  t,
  type Lang,
} from '../lib/i18n';

declare global {
  interface Window {
    __pmrI18nLoaded?: boolean;
    PMRI18n?: {
      lang: () => Lang;
      setLang: (lang: Lang) => void;
      t: (key: string, vars?: Record<string, string | number>) => string;
    };
  }
}

let current: Lang = DEFAULT_LANG;

export function getLang(): Lang {
  return current;
}

/** Translate with the active language. Use this for dynamic copy rendered by scripts. */
export function translate(key: string, vars?: Record<string, string | number>): string {
  return t(current, key, vars);
}

function applyAttributes(lang: Lang): void {
  document.querySelectorAll<HTMLElement>('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    if (key) (el as HTMLInputElement).placeholder = t(lang, key);
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria-label]').forEach((el) => {
    const key = el.dataset.i18nAriaLabel;
    if (key) el.setAttribute('aria-label', t(lang, key));
  });
}

/** Apply a language to the page: text, attributes, root lang, and the switch. */
export function applyLanguage(lang: Lang): void {
  current = normalizeLang(lang);
  document.documentElement.lang = current;

  // Static markup: Indonesian stays in the HTML as the no-JS fallback.
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (!key) return;
    el.innerHTML = t(current, key);
  });
  applyAttributes(current);

  const select = document.getElementById('language') as HTMLSelectElement | null;
  if (select && select.value !== current) select.value = current;

  const menuBtn = document.getElementById('mobileMenuButton');
  if (menuBtn) {
    const open = menuBtn.getAttribute('aria-expanded') === 'true';
    menuBtn.setAttribute('aria-label', t(current, open ? 'nav.menuClose' : 'nav.menuOpen'));
  }

  document.dispatchEvent(new CustomEvent('pmr:languagechange', { detail: { lang: current } }));
}

export function setLang(lang: Lang): void {
  const next = normalizeLang(lang);
  storeLang(next);
  applyLanguage(next);
}

function init(): void {
  // Admin and login stay Indonesian: the layout marks them with data-translate="off".
  if (document.body?.dataset.translate !== 'on') return;

  applyLanguage(readStoredLang());

  const select = document.getElementById('language') as HTMLSelectElement | null;
  if (select) {
    select.addEventListener('change', () => setLang(select.value as Lang));
  }
}

if (typeof document !== 'undefined' && !window.__pmrI18nLoaded) {
  window.__pmrI18nLoaded = true;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.PMRI18n = {
    lang: getLang,
    setLang,
    t: translate,
  };
}
