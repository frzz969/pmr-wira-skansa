import { describe, expect, it, vi } from 'vitest';
import {
  analyzeCsvImport,
  pushSnapshot,
  readSnapshots,
  restoreLatestSnapshot,
  resolveConfirmFallback,
  safeResetConfig,
  safeSaveConfig,
  validateAndNormalizeConfig,
  CONFIG_KEY,
  SNAPSHOT_KEY,
} from '../src/lib/config';

type MemoryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { values: Map<string, string> };

function memoryStorage(seed?: Record<string, string>): MemoryStorage {
  const values = new Map<string, string>(Object.entries(seed || {}));
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, String(value)); }),
    removeItem: vi.fn((key: string) => { values.delete(key); }),
  };
}

const baseConfig = {
  admin: { pin: '1234' },
  announcement: { status: 'open', publishAt: '2026-12-04T10:00:00.000Z', countdownSeconds: 3, whatsappGroupUrl: 'https://wa.me/x' },
  participants: {
    'Budi|X PM 1': 'Lolos',
    ' Sari | X PM 2 ': 'Tidak Lolos',
  },
};

describe('validateAndNormalizeConfig', () => {
  it('normalizes valid config and trims participants', () => {
    const res = validateAndNormalizeConfig(baseConfig);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.config.admin?.pin).toBe('1234');
    expect(res.config.announcement?.status).toBe('open');
    expect(res.config.announcement?.publishAt).toBe('2026-12-04T10:00:00.000Z');
    expect(res.config.participants?.['Budi|X PM 1']).toBe('Lolos');
    expect(res.config.participants?.['Sari|X PM 2']).toBe('Tidak Lolos');
    expect(Object.keys(res.config.participants || {})).toHaveLength(2);
  });

  it('rejects invalid status values', () => {
    const res = validateAndNormalizeConfig({
      announcement: { status: 'open' },
      participants: { 'A|B': 'Menunggu' },
    });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errors[0]).toMatch(/Status peserta/);
  });

  it('rejects invalid participant key', () => {
    const res = validateAndNormalizeConfig({
      announcement: { status: 'open' },
      participants: { 'TanpaKelas': 'Lolos' },
    });
    expect(res.ok).toBe(false);
  });

  it('whitelists announcement status', () => {
    const bad = validateAndNormalizeConfig({ announcement: { status: 'draft' }, participants: {} });
    expect(bad.ok).toBe(false);
    const ok = validateAndNormalizeConfig({ announcement: { status: 'closed' }, participants: {} });
    expect(ok.ok).toBe(true);
  });

  it('normalizes publishAt and rejects invalid date', () => {
    const ok = validateAndNormalizeConfig({ announcement: { status: 'open', publishAt: '' }, participants: {} });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.config.announcement?.publishAt).toBe('');

    const bad = validateAndNormalizeConfig({ announcement: { status: 'open', publishAt: 'bukan-tanggal' }, participants: {} });
    expect(bad.ok).toBe(false);
  });

  it('normalizes countdownSeconds safely', () => {
    const res = validateAndNormalizeConfig({ announcement: { status: 'open', countdownSeconds: 99 }, participants: {} });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.config.announcement?.countdownSeconds).toBe(10);
  });

  it('preserves a valid layanan object through normalization', () => {
    const res = validateAndNormalizeConfig({
      ...baseConfig,
      layanan: {
        note: '  Layanan sekolah  ',
        items: [
          {
            id: ' konsultasi ',
            title: ' Konsultasi PMR ',
            schedule: ' Senin 07.00 ',
            entries: [{ label: ' Lokasi ', value: ' Ruang PMR ' }],
          },
        ],
      },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.config.layanan).toEqual({
      note: 'Layanan sekolah',
      items: [
        {
          id: 'konsultasi',
          title: 'Konsultasi PMR',
          schedule: 'Senin 07.00',
          entries: [{ label: 'Lokasi', value: 'Ruang PMR' }],
        },
      ],
    });
  });

  it('leaves layanan undefined when the key is missing', () => {
    const res = validateAndNormalizeConfig(baseConfig);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.config.layanan).toBeUndefined();
  });

  it('drops a layanan entry that contains only empty strings', () => {
    const res = validateAndNormalizeConfig({
      ...baseConfig,
      layanan: {
        note: '',
        items: [
          {
            id: 'konsultasi',
            title: 'Konsultasi',
            schedule: '',
            entries: [
              { label: '', value: '' },
              { label: ' Lokasi ', value: ' Ruang PMR ' },
            ],
          },
        ],
      },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.config.layanan?.items[0].entries).toEqual([{ label: 'Lokasi', value: 'Ruang PMR' }]);
  });

  it('preserves a valid FAQ category through normalization', () => {
    const res = validateAndNormalizeConfig({
      ...baseConfig,
      faq: [{ q: ' Cara daftar? ', a: ' Isi formulir. ', category: ' rekrutmen ' }],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.config.faq).toEqual([{ q: 'Cara daftar?', a: 'Isi formulir.', category: 'rekrutmen' }]);
  });

  it('drops an unknown FAQ category', () => {
    const res = validateAndNormalizeConfig({
      ...baseConfig,
      faq: [{ q: 'Q', a: 'A', category: 'lainnya' }],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.config.faq?.[0]).toEqual({ q: 'Q', a: 'A' });
    expect(res.config.faq?.[0].category).toBeUndefined();
  });

  it('dedupes semantic participant keys and keeps valid status', () => {
    const res = validateAndNormalizeConfig({
      announcement: { status: 'open' },
      participants: { ' Budi |X PM 1 ': 'Lolos', 'Budi|X PM 1': 'Tidak Lolos' },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Object.keys(res.config.participants || {})).toEqual(['Budi|X PM 1']);
    expect(res.config.participants?.['Budi|X PM 1']).toBe('Tidak Lolos');
    expect(res.warnings.length).toBeGreaterThan(0);
  });
});

describe('transactional import safety (building blocks)', () => {
  it('does not overwrite storage when validation fails', () => {
    const storage = memoryStorage({ [CONFIG_KEY]: JSON.stringify(baseConfig) });
    const before = storage.values.get(CONFIG_KEY);
    const validated = validateAndNormalizeConfig({ announcement: { status: 'open' }, participants: { 'A|B': 'invalid' } });
    expect(validated.ok).toBe(false);
    // caller must not save when invalid
    if (validated.ok) safeSaveConfig(storage, validated.config);
    expect(storage.values.get(CONFIG_KEY)).toBe(before);
  });

  it('saves normalized config when valid', () => {
    const storage = memoryStorage({ [CONFIG_KEY]: JSON.stringify({ old: true }) });
    const validated = validateAndNormalizeConfig(baseConfig);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    const saved = safeSaveConfig(storage, validated.config);
    expect(saved.ok).toBe(true);
    const stored = JSON.parse(storage.values.get(CONFIG_KEY) || '{}');
    expect(stored.participants['Sari|X PM 2']).toBe('Tidak Lolos');
  });
});

describe('snapshot backup/restore', () => {
  it('pushes snapshot and restore returns validated config', () => {
    const storage = memoryStorage();
    const valid = validateAndNormalizeConfig(baseConfig);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const pushed = pushSnapshot(storage, valid.config, 'before-import-json', Date.parse('2026-12-04T10:00:00.000Z'));
    expect(pushed.ok).toBe(true);
    const snaps = readSnapshots(storage);
    expect(snaps).toHaveLength(1);
    expect(snaps[0].reason).toBe('before-import-json');
    expect(snaps[0].v).toBe(1);

    // mutate active config
    storage.values.set(CONFIG_KEY, JSON.stringify({ broken: true }));
    const restored = restoreLatestSnapshot(storage);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.config.participants?.['Budi|X PM 1']).toBe('Lolos');
    const active = JSON.parse(storage.values.get(CONFIG_KEY) || '{}');
    expect(active.participants['Budi|X PM 1']).toBe('Lolos');
  });

  it('keeps active config when snapshot is corrupted', () => {
    const storage = memoryStorage({
      [CONFIG_KEY]: JSON.stringify(baseConfig),
      [SNAPSHOT_KEY]: JSON.stringify([{ v: 1, at: '2026-01-01T00:00:00.000Z', reason: 'bad', config: { announcement: { status: 'broken' }, participants: {} } }]),
    });
    const before = storage.values.get(CONFIG_KEY);
    const restored = restoreLatestSnapshot(storage);
    expect(restored.ok).toBe(false);
    expect(storage.values.get(CONFIG_KEY)).toBe(before);
  });

  it('limits snapshot count', () => {
    const storage = memoryStorage();
    const valid = validateAndNormalizeConfig(baseConfig);
    if (!valid.ok) throw new Error('fixture invalid');
    for (let i = 0; i < 10; i++) {
      pushSnapshot(storage, valid.config, `s-${i}`, Date.parse('2026-12-04T10:00:00.000Z') + i);
    }
    const snaps = readSnapshots(storage);
    expect(snaps.length).toBeLessThanOrEqual(8);
    expect(snaps[snaps.length - 1].reason).toBe('s-9');
  });

  it('safeResetConfig removes only config key', () => {
    const storage = memoryStorage({ [CONFIG_KEY]: '{"a":1}', other: 'keep' });
    const res = safeResetConfig(storage);
    expect(res.ok).toBe(true);
    expect(storage.values.has(CONFIG_KEY)).toBe(false);
    expect(storage.values.get('other')).toBe('keep');
  });
});

describe('CSV duplicate/overwrite analysis', () => {
  it('reports duplicates in file and overwrite against existing', () => {
    const analysis = analyzeCsvImport(
      [
        { nama: 'Budi', kelas: 'X PM 1', status: 'Lolos' },
        { nama: 'Budi', kelas: 'X PM 1', status: 'Tidak Lolos' },
        { nama: 'Sari', kelas: 'X PM 2', status: 'Lolos' },
      ],
      { 'Budi|X PM 1': 'Lolos' }
    );
    expect(analysis.duplicatesInFile).toEqual(['Budi|X PM 1']);
    expect(analysis.overwriteKeys).toContain('Budi|X PM 1');
    expect(analysis.overwriteKeys).not.toContain('Sari|X PM 2');
    // last duplicate wins
    const budi = analysis.uniqueRows.find((r) => r.key === 'Budi|X PM 1');
    expect(budi?.status).toBe('Tidak Lolos');
    expect(analysis.uniqueRows).toHaveLength(2);
  });
});

describe('dialog fallback helper', () => {
  it('uses native dialog path when available', () => {
    const res = resolveConfirmFallback(true, 'msg');
    expect(res).toEqual({ confirmed: false, usedFallback: false, unsupported: false });
  });

  it('falls back to confirm function when dialog unavailable', () => {
    const confirmFn = vi.fn(() => true);
    const res = resolveConfirmFallback(false, 'hapus?', confirmFn);
    expect(confirmFn).toHaveBeenCalledWith('hapus?');
    expect(res.confirmed).toBe(true);
    expect(res.usedFallback).toBe(true);
    expect(res.unsupported).toBe(false);
  });

  it('reports unsupported when no dialog and no confirm function', () => {
    const res = resolveConfirmFallback(false, 'hapus?', null);
    expect(res.confirmed).toBe(false);
    expect(res.unsupported).toBe(true);
  });
});
