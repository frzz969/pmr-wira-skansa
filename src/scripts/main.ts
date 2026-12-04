import { validateAndNormalizeConfig } from '../lib/config';

export type SiteConfig = {
  admin?: { pin?: string };
  site?: { name?: string; unit?: string; school?: string; motto?: string; year?: string };
  contact?: { instagram?: string; instagramUrl?: string; email?: string; address?: string; school?: string };
  announcement?: {
    status?: 'open' | 'closed' | string;
    title?: string;
    note?: string;
    countdownSeconds?: number;
    whatsappGroupUrl?: string;
    closedMessage?: string;
    publishAt?: string;
  };
  correctionNote?: string;
  recruitment?: {
    title?: string;
    intro?: string;
    requirements?: string[];
    stages?: Array<{ name: string; desc: string }>;
    timeline?: Array<{ item: string; date: string }>;
    notes?: string[];
  };
  faq?: Array<{ q: string; a: string }>;
  schedule?: {
    welcomeTitle?: string;
    welcomeLead?: string;
    orientation?: { title?: string; date?: string; time?: string; location?: string; note?: string };
    dressCode?: string[];
    itemsToBring?: string[];
    pic?: { name?: string; contact?: string };
    notes?: string[];
  };
  participants?: Record<string, string>;
};

export type ConfigLoadSource = 'local' | 'default' | 'fallback-default';
export type ConfigErrorKind = 'parse' | 'validation' | 'storage' | 'save' | 'reset' | 'default-load';
export type ConfigState = {
  source: ConfigLoadSource;
  ok: boolean;
  errorKind?: ConfigErrorKind;
  error?: string;
  warnings: string[];
};

declare global {
  interface Window {
    PMR: {
      CONFIG_KEY: string;
      base: string;
      loadJSON: <T = unknown>(url: string) => Promise<T>;
      escapeHTML: (text: unknown) => string;
      getConfig: () => Promise<SiteConfig>;
      saveConfig: (config: SiteConfig) => void;
      resetConfig: () => void;
      getDefaultConfig: () => Promise<SiteConfig>;
      getConfigState: () => ConfigState;
    };
    toggleMobileMenu?: () => void;
    __pmrMainLoaded?: boolean;
  }
}

const CONFIG_KEY = 'pmr_site_config';
const base = typeof document !== 'undefined' ? (document.body?.dataset.base || '/') : '/';

let configState: ConfigState = { source: 'default', ok: true, warnings: [] };

function cloneConfig<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

function setConfigState(next: ConfigState): ConfigState {
  configState = { ...next, warnings: [...(next.warnings || [])] };
  return getConfigState();
}

function toErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function logConfigError(kind: ConfigErrorKind, message: string): void {
  console.error(`[PMR config:${kind}] ${message}`);
}

async function loadJSON<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat data: ' + url);
  return (await res.json()) as T;
}

function escapeHTML(text: unknown): string {
  if (typeof document === 'undefined') {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

export async function getDefaultConfig(): Promise<SiteConfig> {
  let raw: unknown;
  try {
    raw = await loadJSON<unknown>(`${base}data/site-config.json`);
  } catch (err) {
    const error = toErrorMessage(err, 'Gagal memuat config default.');
    setConfigState({ source: 'default', ok: false, errorKind: 'default-load', error, warnings: [] });
    logConfigError('default-load', error);
    throw err instanceof Error ? err : new Error(error);
  }

  const validated = validateAndNormalizeConfig(raw);
  if (!validated.ok) {
    const error = validated.errors[0] || 'Config default tidak valid.';
    setConfigState({ source: 'default', ok: false, errorKind: 'validation', error, warnings: [] });
    logConfigError('validation', error);
    throw new Error(error);
  }

  return cloneConfig(validated.config);
}

export async function getConfig(): Promise<SiteConfig> {
  let local: string | null = null;
  try {
    local = localStorage.getItem(CONFIG_KEY);
  } catch (err) {
    const error = toErrorMessage(err, 'Gagal membaca localStorage config.');
    logConfigError('storage', error);
    try {
      const fallback = await getDefaultConfig();
      setConfigState({ source: 'fallback-default', ok: false, errorKind: 'storage', error, warnings: [] });
      return fallback;
    } catch {
      setConfigState({ source: 'fallback-default', ok: false, errorKind: 'storage', error, warnings: [] });
      throw err instanceof Error ? err : new Error(error);
    }
  }

  if (local) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(local);
    } catch (err) {
      const error = toErrorMessage(err, 'Config lokal rusak (JSON tidak bisa diparse).');
      logConfigError('parse', error);
      const fallback = await getDefaultConfig();
      setConfigState({ source: 'fallback-default', ok: false, errorKind: 'parse', error, warnings: [] });
      return fallback;
    }

    const validated = validateAndNormalizeConfig(parsed);
    if (!validated.ok) {
      const error = validated.errors[0] || 'Config lokal tidak valid.';
      logConfigError('validation', error);
      const fallback = await getDefaultConfig();
      setConfigState({ source: 'fallback-default', ok: false, errorKind: 'validation', error, warnings: [] });
      return fallback;
    }

    setConfigState({ source: 'local', ok: true, warnings: validated.warnings });
    return cloneConfig(validated.config);
  }

  const def = await getDefaultConfig();
  setConfigState({ source: 'default', ok: true, warnings: [] });
  return def;
}

export function saveConfig(config: SiteConfig): void {
  const validated = validateAndNormalizeConfig(config);
  if (!validated.ok) {
    const error = validated.errors[0] || 'Config tidak valid.';
    setConfigState({ source: configState.source, ok: false, errorKind: 'validation', error, warnings: [] });
    logConfigError('validation', error);
    throw new Error(error);
  }

  const payload = JSON.stringify(validated.config);
  try {
    localStorage.setItem(CONFIG_KEY, payload);
  } catch (err) {
    const error = toErrorMessage(err, 'Gagal menyimpan config ke localStorage.');
    setConfigState({ source: configState.source, ok: false, errorKind: 'save', error, warnings: validated.warnings });
    logConfigError('save', error);
    throw new Error(error);
  }

  setConfigState({ source: 'local', ok: true, warnings: validated.warnings });
}

export function resetConfig(): void {
  try {
    localStorage.removeItem(CONFIG_KEY);
  } catch (err) {
    const error = toErrorMessage(err, 'Gagal menghapus config lokal.');
    setConfigState({ source: configState.source, ok: false, errorKind: 'reset', error, warnings: [] });
    logConfigError('reset', error);
    throw new Error(error);
  }
  setConfigState({ source: 'default', ok: true, warnings: [] });
}

export function getConfigState(): ConfigState {
  return { ...configState, warnings: [...configState.warnings] };
}

if (typeof window !== 'undefined') {
  window.PMR = {
    CONFIG_KEY,
    base,
    loadJSON,
    escapeHTML,
    getConfig,
    saveConfig,
    resetConfig,
    getDefaultConfig,
    getConfigState,
  };
}

let revealObserver: IntersectionObserver | null = null;

function getRevealObserver(): IntersectionObserver | null {
  if (revealObserver) return revealObserver;
  const IO = typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : null;
  if (!IO) return null;
  revealObserver = new IO((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        (entry.target as HTMLElement).classList.add('is-visible');
        revealObserver?.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  return revealObserver;
}

export function syncReveal(root: ParentNode = document): void {
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (root instanceof HTMLElement && root.matches('[data-reveal]')) items.push(root);
  const pending = items.filter((el) => !el.classList.contains('is-visible'));
  if (!pending.length) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    pending.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = getRevealObserver();
  if (!io) {
    pending.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  pending.forEach((el) => io.observe(el));
}

function watchRevealMutations(): void {
  if (!('MutationObserver' in window)) return;
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of Array.from(m.addedNodes)) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches('[data-reveal]')) syncReveal(node.parentNode || document);
        if (node.querySelector('[data-reveal]')) syncReveal(node);
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
}

if (typeof window !== 'undefined' && !window.__pmrMainLoaded) {
  window.__pmrMainLoaded = true;

  const nav = document.getElementById('mainNav');
  const btn = document.getElementById('mobileMenuButton') as HTMLButtonElement | null;

  function closeMenu(): void {
    if (!nav || !btn) return;
    nav.classList.remove('show');
    btn.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileMenu(): void {
    if (!nav || !btn) return;
    const isOpen = nav.classList.toggle('show');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  window.toggleMobileMenu = toggleMobileMenu;
  btn?.addEventListener('click', toggleMobileMenu);

  document.addEventListener('click', (e) => {
    if (!nav || !btn || !nav.classList.contains('show')) return;
    const target = e.target as Node | null;
    if (target && !nav.contains(target) && !btn.contains(target)) closeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav && nav.classList.contains('show')) {
      closeMenu();
      btn?.focus();
    }
  });

  nav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  document.documentElement.classList.add('reveal-ready');
  syncReveal(document);
  watchRevealMutations();
}
