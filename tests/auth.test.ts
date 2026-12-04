import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIT_KEY,
  DEFAULT_PIN,
  SESSION_KEY,
  SESSION_USER_KEY,
  appendAudit,
  adminHref,
  checkPin,
  clearSession,
  clearSessionFlag,
  clearSessionInfo,
  countAudit,
  isSessionActive,
  isValidPin,
  loginHref,
  readSession,
  readSessionInfo,
  saveSession,
  writeSession,
} from '../src/lib/auth';

type MemoryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & {
  values: Map<string, string>;
};

function memoryStorage(): MemoryStorage {
  const values = new Map<string, string>();
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, String(value)); }),
    removeItem: vi.fn((key: string) => { values.delete(key); }),
  };
}

describe('PIN lokal', () => {
  it('menerima PIN yang sama', () => {
    expect(isValidPin('1234', '1234')).toBe(true);
  });

  it('menolak PIN salah', () => {
    expect(isValidPin('0000', '1234')).toBe(false);
  });

  it('membeda huruf besar dan spasi', () => {
    expect(isValidPin(' abcd ', 'abcd')).toBe(false);
    expect(isValidPin('ABCD', 'abcd')).toBe(false);
  });

  it('menolak input kosong', () => {
    expect(isValidPin('', '1234')).toBe(false);
  });

  it('checkPin memakai PIN bawaan saat PIN konfigurasi kosong', () => {
    expect(checkPin(DEFAULT_PIN, '')).toBe(true);
    expect(checkPin('salah', '')).toBe(false);
  });
});

describe('sesi login lokal', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = memoryStorage();
  });

  it('menyimpan sesi ke storage yang disuntik', () => {
    saveSession(storage, { loggedIn: true });
    expect(storage.setItem).toHaveBeenCalledWith(SESSION_KEY, expect.any(String));
    expect(storage.values.has(SESSION_KEY)).toBe(true);
  });

  it('membaca sesi yang tersimpan', () => {
    saveSession(storage, { loggedIn: true });
    expect(readSession(storage)).toBe(true);
    expect(isSessionActive(storage)).toBe(true);
  });

  it('mengembalikan false saat sesi belum ada', () => {
    expect(readSession(storage)).toBe(false);
    expect(isSessionActive(storage)).toBe(false);
  });

  it('logout menghapus flag sesi', () => {
    saveSession(storage, { loggedIn: true });
    expect(readSession(storage)).toBe(true);
    clearSession(storage);
    expect(storage.removeItem).toHaveBeenCalledWith(SESSION_KEY);
    expect(readSession(storage)).toBe(false);
  });

  it('clearSessionFlag menghapus flag sesi', () => {
    saveSession(storage, { loggedIn: true });
    clearSessionFlag(storage);
    expect(storage.values.has(SESSION_KEY)).toBe(false);
    expect(readSession(storage)).toBe(false);
  });

  it('logout aman saat sesi sudah kosong', () => {
    expect(() => clearSession(storage)).not.toThrow();
    expect(() => clearSessionInfo(storage)).not.toThrow();
    expect(readSession(storage)).toBe(false);
  });

  it('readSessionInfo mengembalikan tidak aktif saat belum login', () => {
    expect(readSessionInfo(storage)).toEqual({ active: false, user: '', at: '' });
  });

  it('logout menghapus semua detail sesi', () => {
    const now = Date.parse('2026-12-04T10:00:00.000Z');
    writeSession('Pengurus PMR Wira', storage, now);
    expect(readSessionInfo(storage).active).toBe(true);
    expect(storage.values.has(`${SESSION_KEY}_at`)).toBe(true);
    clearSessionInfo(storage);
    expect(readSessionInfo(storage)).toEqual({ active: false, user: '', at: '' });
    expect(storage.values.has(SESSION_USER_KEY)).toBe(false);
  });

  it('sesi tersimpan tidak membawa data peserta', () => {
    writeSession('Pengurus PMR Wira', storage, Date.parse('2026-12-04T10:00:00.000Z'));
    for (const value of storage.values.values()) {
      expect(value).not.toMatch(/Lolos|Tidak Lolos|Nama\|Kelas/);
    }
  });
});

describe('audit log lokal', () => {
  it('menambah entri dan menghitung jumlah', () => {
    const storage = memoryStorage();
    const now = Date.parse('2026-12-04T10:00:00.000Z');
    appendAudit('login', 'Pengurus masuk', storage, now);
    appendAudit('simpan', 'Ubah config', storage, now + 1000);
    expect(countAudit(storage)).toBe(2);
    const raw = storage.values.get(AUDIT_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw as string);
    expect(parsed[0].action).toBe('login');
    expect(parsed[1].detail).toBe('Ubah config');
  });

  it('membatasi audit log ke 200 entri', () => {
    const storage = memoryStorage();
    for (let i = 0; i < 205; i += 1) {
      appendAudit('aksi', `detail-${i}`, storage, Date.parse('2026-12-04T10:00:00.000Z') + i);
    }
    expect(countAudit(storage)).toBe(200);
    const parsed = JSON.parse(storage.values.get(AUDIT_KEY) as string);
    expect(parsed[0].detail).toBe('detail-5');
    expect(parsed[199].detail).toBe('detail-204');
  });
});

describe('route helper', () => {
  it('membuat href login/admin dari base', () => {
    expect(loginHref('/pmr-wira-skansa')).toBe('/pmr-wira-skansa/login/');
    expect(adminHref('/pmr-wira-skansa/')).toBe('/pmr-wira-skansa/admin/');
    expect(loginHref('/')).toBe('/login/');
  });
});

describe('session TTL lokal', () => {
  it('session aktif sebelum TTL habis', () => {
    const storage = memoryStorage();
    const now = Date.parse('2026-12-04T10:00:00.000Z');
    writeSession('Pengurus PMR Wira', storage, now);
    expect(readSession(storage, now + 1000)).toBe(true);
    expect(readSessionInfo(storage, now + 1000).active).toBe(true);
  });

  it('session expired setelah TTL habis', () => {
    const storage = memoryStorage();
    const now = Date.parse('2026-12-04T10:00:00.000Z');
    writeSession('Pengurus PMR Wira', storage, now);
    const later = now + (1000 * 60 * 60 * 8) + 1;
    expect(readSession(storage, later)).toBe(false);
    expect(readSessionInfo(storage, later)).toEqual({ active: false, user: '', at: '' });
  });

  it('legacy session tanpa timestamp tetap dianggap aktif (kompatibilitas)', () => {
    const storage = memoryStorage();
    storage.values.set(SESSION_KEY, '1');
    expect(readSession(storage, Date.parse('2026-12-04T10:00:00.000Z'))).toBe(true);
  });
});
