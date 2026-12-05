import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getConfig, getConfigState, getDefaultConfig, resetConfig, saveConfig } from '../src/scripts/main';

const DEFAULT_CONFIG = {
  admin: { pin: 'pmrwira26' },
  site: { name: 'PMR Wira', unit: 'Wira', school: 'SMK Negeri 1 Sukoharjo', motto: 'Siamo Tutti Fratelli', year: '2026' },
  contact: { instagram: '@pmrwira_smkn1skh', instagramUrl: 'https://www.instagram.com/pmrwira_smkn1skh/', tiktok: '@pmrwiraskansaa', tiktokUrl: 'https://www.tiktok.com/@pmrwiraskansaa', email: 'pmr.skansa@gmail.com', address: 'Kepuh, Cemani, Grogol, Sukoharjo', school: 'SMK Negeri 1 Sukoharjo' },
  announcement: { status: 'open', title: 'Pengumuman', note: 'Catatan', countdownSeconds: 3, whatsappGroupUrl: '', closedMessage: '', publishAt: '2026-03-01T00:00:00.000Z' },
  correctionNote: '',
  recruitment: { title: 'Recruitment', intro: 'Intro', requirements: ['A'], stages: [{ name: 'Tahap 1', desc: 'Desc' }], timeline: [{ item: 'Daftar', date: 'Besok' }], notes: ['Note'] },
  faq: [{ q: 'Q', a: 'A' }],
  schedule: { welcomeTitle: 'Welcome', welcomeLead: 'Lead', orientation: { title: 'Orientasi', date: 'Senin', time: '07.00', location: 'Sekolah', note: '' }, dressCode: ['Seragam'], itemsToBring: ['Botol'], pic: { name: 'PIC', contact: '08' }, notes: ['Note'] },
  participants: { 'Ari|X PM 1': 'Lolos', 'Budi|X PM 2': 'Tidak Lolos' },
};

function makeLocalStorageMock(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: vi.fn((key: string) => (store.has(key) ? store.get(key)! : null)),
    setItem: vi.fn((key: string, value: string) => { store.set(key, String(value)); }),
    removeItem: vi.fn((key: string) => { store.delete(key); }),
    clear: vi.fn(() => { store.clear(); }),
    key: vi.fn((i: number) => Array.from(store.keys())[i] ?? null),
    get length() { return store.size; },
    _store: store,
  };
}

beforeEach(() => {
  const ls = makeLocalStorageMock();
  vi.stubGlobal('localStorage', ls);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(DEFAULT_CONFIG)) })));
});

describe('main config path', () => {
  it('falls back to validated default when localStorage JSON is broken and does not overwrite it', async () => {
    (localStorage as any)._store.set('pmr_site_config', '{broken');
    const cfg = await getConfig();
    const state = getConfigState();

    expect(cfg.participants?.['Ari|X PM 1']).toBe('Lolos');
    expect(state.source).toBe('fallback-default');
    expect(state.ok).toBe(false);
    expect(state.errorKind).toBe('parse');
    expect(localStorage.getItem('pmr_site_config')).toBe('{broken');
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('falls back when required shape/fields invalid (missing participants object)', async () => {
    localStorage.setItem('pmr_site_config', JSON.stringify({ announcement: { status: 'open' } }));
    (localStorage.setItem as any).mockClear();
    const cfg = await getConfig();
    const state = getConfigState();

    expect(Object.keys(cfg.participants || {}).length).toBe(2);
    expect(state.source).toBe('fallback-default');
    expect(state.ok).toBe(false);
    expect(state.errorKind).toBe('validation');
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('falls back when status/key invalid', async () => {
    const bad = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    bad.participants = { 'NamaTanpaKelas': 'Maybe' };
    localStorage.setItem('pmr_site_config', JSON.stringify(bad));
    (localStorage.setItem as any).mockClear();

    const cfg = await getConfig();
    const state = getConfigState();

    expect(cfg.participants?.['Ari|X PM 1']).toBe('Lolos');
    expect(state.errorKind).toBe('validation');
    expect(state.ok).toBe(false);
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('saveConfig validates then commits; storage failure does not corrupt existing valid config', async () => {
    const good = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    localStorage.setItem('pmr_site_config', JSON.stringify(good));

    const bad = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    bad.participants = { 'A|X': 'Lolos' };
    bad.announcement.status = 'broken';

    expect(() => saveConfig(bad as any)).toThrow();
    expect(localStorage.getItem('pmr_site_config')).toBe(JSON.stringify(good));
    expect(getConfigState().errorKind).toBe('validation');

    const throwing = makeLocalStorageMock({ 'pmr_site_config': JSON.stringify(good) });
    throwing.setItem.mockImplementation(() => { throw new Error('quota'); });
    vi.stubGlobal('localStorage', throwing);

    const next = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    next.site.name = 'Berubah';
    expect(() => saveConfig(next as any)).toThrow(/quota/);
    expect(throwing._store.get('pmr_site_config')).toBe(JSON.stringify(good));
    expect(getConfigState().errorKind).toBe('save');
  });

  it('default config is immutable across callers', async () => {
    const a = await getDefaultConfig();
    (a.site as any).name = 'MUTATED';
    (a.participants as any)['X|Y'] = 'Lolos';

    const b = await getDefaultConfig();
    expect(b.site?.name).toBe('PMR Wira');
    expect(b.participants?.['X|Y']).toBeUndefined();
  });

  it('resetConfig throws on storage failure and reports error state', () => {
    const throwing = makeLocalStorageMock({ 'pmr_site_config': '{"x":1}' });
    throwing.removeItem.mockImplementation(() => { throw new Error('denied'); });
    vi.stubGlobal('localStorage', throwing);

    expect(() => resetConfig()).toThrow(/denied/);
    expect(throwing._store.get('pmr_site_config')).toBe('{"x":1}');
    expect(getConfigState().errorKind).toBe('reset');
  });
});
