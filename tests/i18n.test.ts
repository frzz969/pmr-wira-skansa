import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANG,
  LANG_STORAGE_KEY,
  SUPPORTED_LANGS,
  TRANSLATION_ENTRIES,
  getDictionaryKeys,
  normalizeLang,
  t,
  translations,
} from '../src/lib/i18n';

describe('i18n dictionary integrity', () => {
  it('every registered key has both Indonesian and English text', () => {
    for (const [key, id, en] of TRANSLATION_ENTRIES) {
      expect(key.trim(), 'key must not be empty').not.toBe('');
      expect(typeof id, `${key} id`).toBe('string');
      expect(typeof en, `${key} en`).toBe('string');
      expect(id.trim(), `${key} has empty id`).not.toBe('');
      expect(en.trim(), `${key} has empty en`).not.toBe('');
    }
  });

  it('has no duplicate keys', () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const [key] of TRANSLATION_ENTRIES) {
      if (seen.has(key)) duplicates.push(key);
      seen.add(key);
    }
    expect(duplicates).toEqual([]);
    expect(getDictionaryKeys()).toHaveLength(seen.size);
  });

  it('builds both language dictionaries from the same key set', () => {
    const keys = getDictionaryKeys();
    for (const lang of SUPPORTED_LANGS) {
      expect(Object.keys(translations[lang]).sort()).toEqual([...keys].sort());
    }
  });

  it('keeps the storage key stable', () => {
    expect(LANG_STORAGE_KEY).toBe('pmr_lang');
  });
});

describe('i18n helpers', () => {
  it('defaults to Indonesian and only accepts known languages', () => {
    expect(DEFAULT_LANG).toBe('id');
    expect(normalizeLang(null)).toBe('id');
    expect(normalizeLang('')).toBe('id');
    expect(normalizeLang('fr')).toBe('id');
    expect(normalizeLang('en')).toBe('en');
    expect(normalizeLang('id')).toBe('id');
  });

  it('translates per language and interpolates variables', () => {
    expect(t('id', 'nav.home')).toBe('Beranda');
    expect(t('en', 'nav.home')).toBe('Home');
    expect(t('en', 'info.countFiltered', { visible: 2, total: 5 })).toBe('Showing 2 of 5 questions.');
    expect(t('id', 'info.countFiltered', { visible: 2, total: 5 })).toBe('Menampilkan 2 dari 5 pertanyaan.');
  });

  it('falls back to Indonesian, then the key itself', () => {
    expect(t('en', 'tidak.ada.key')).toBe('tidak.ada.key');
    expect(t('id', 'nav.home')).toBe('Beranda');
  });

  it('keeps unused placeholders intact', () => {
    expect(t('en', 'cek.noticeScheduledBody')).toContain('{date}');
    expect(t('en', 'cek.noticeScheduledBody', { date: '1 Januari 2027' })).toContain('1 Januari 2027');
  });
});

describe('i18n markup keys', () => {
  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
  }

  it('every data-i18n key used in src exists in the dictionary', () => {
    const registered = new Set(getDictionaryKeys());
    const used = new Set<string>();
    const attr = /data-i18n(?:-placeholder|-aria-label)?="([^"]+)"/g;
    for (const file of walk('src').filter((f) => /\.(astro|ts)$/.test(f))) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(attr)) used.add(match[1]);
    }
    const missing = [...used].filter((key) => !registered.has(key));
    expect(missing).toEqual([]);
  });
});
