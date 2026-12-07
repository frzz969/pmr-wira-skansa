import { AUDIT_KEY } from './auth';
import type { SiteConfig } from '../scripts/main';
import { makeParticipantKey, normalizeStatus } from './participants';

export const CONFIG_KEY = 'pmr_site_config';
export const SNAPSHOT_KEY = 'pmr_site_config_snapshots';
export const SNAPSHOT_LIMIT = 8;
export const SNAPSHOT_VERSION = 1;

export type ConfigValidation =
  | { ok: true; config: SiteConfig; warnings: string[] }
  | { ok: false; errors: string[] };

export type AuditSnapshotEntry = { at: string; action: string; detail: string };

export type ConfigSnapshot = {
  v: number;
  at: string;
  reason: string;
  config: SiteConfig;
  audit?: AuditSnapshotEntry[];
};

export type CsvImportAnalysis = {
  uniqueRows: Array<{ nama: string; kelas: string; status: 'Lolos' | 'Tidak Lolos'; key: string }>;
  duplicatesInFile: string[];
  overwriteKeys: string[];
  errors: string[];
};

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} harus berupa objek.`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

export function sanitizeHttpUrl(value: unknown): string {
  const raw = asString(value).trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return raw;
  } catch {
    return '';
  }
}

function normalizePublishAt(value: unknown): string {
  const raw = asString(value).trim();
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error('publishAt tidak valid. Gunakan format tanggal ISO.');
  return d.toISOString();
}

function normalizeAnnouncementStatus(value: unknown): 'open' | 'closed' {
  const raw = asString(value).trim().toLowerCase();
  if (raw === 'open' || raw === 'closed') return raw;
  throw new Error('announcement.status harus "open" atau "closed".');
}

function normalizeCountdownSeconds(value: unknown): number {
  if (value === undefined || value === null || value === '') return 3;
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0) return 3;
  return Math.min(n, 10);
}

function normalizeParticipants(value: unknown): { participants: Record<string, 'Lolos' | 'Tidak Lolos'>; warnings: string[] } {
  const obj = asObject(value, 'participants');
  const out: Record<string, 'Lolos' | 'Tidak Lolos'> = {};
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const [rawKey, rawStatus] of Object.entries(obj)) {
    if (typeof rawStatus !== 'string') throw new Error(`Status peserta "${rawKey}" harus teks.`);
    const idx = rawKey.lastIndexOf('|');
    const nama = (idx >= 0 ? rawKey.slice(0, idx) : rawKey).trim();
    const kelas = (idx >= 0 ? rawKey.slice(idx + 1) : '').trim();
    if (!nama || !kelas) throw new Error(`Key peserta tidak valid: "${rawKey}". Gunakan format Nama|Kelas.`);
    const key = makeParticipantKey(nama, kelas);
    const status = normalizeStatus(rawStatus);
    if (status !== 'Lolos' && status !== 'Tidak Lolos') {
      throw new Error(`Status peserta "${key}" tidak valid. Gunakan "Lolos" atau "Tidak Lolos".`);
    }
    if (seen.has(key)) warnings.push(`Duplikat peserta dinormalisasi: ${key}`);
    seen.add(key);
    out[key] = status;
  }
  return { participants: out, warnings };
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => asString(v).trim()).filter(Boolean);
}

const FAQ_CATEGORIES = new Set(['rekrutmen', 'hasil', 'keanggotaan', 'data', 'privasi']);

function normalizeFaq(value: unknown): Array<{ q: string; a: string; category?: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => {
      const obj = item as Record<string, unknown>;
      const entry: { q: string; a: string; category?: string } = {
        q: asString(obj.q).trim(),
        a: asString(obj.a).trim(),
      };
      const category = asString(obj.category).trim();
      if (FAQ_CATEGORIES.has(category)) entry.category = category;
      return entry;
    })
    .filter((item) => item.q || item.a);
}

function normalizeTimeline(value: unknown): Array<{ item: string; date: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => {
      const obj = item as Record<string, unknown>;
      return { item: asString(obj.item).trim(), date: asString(obj.date).trim() };
    })
    .filter((item) => item.item || item.date);
}

function normalizeStages(value: unknown): Array<{ name: string; desc: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => {
      const obj = item as Record<string, unknown>;
      return { name: asString(obj.name).trim(), desc: asString(obj.desc).trim() };
    })
    .filter((item) => item.name || item.desc);
}

function normalizeLayanan(value: unknown): NonNullable<SiteConfig['layanan']> | undefined {
  if (value === undefined || value === null) return undefined;
  const obj = asObject(value, 'layanan');
  const itemsRaw = Array.isArray(obj.items) ? obj.items : [];
  const items = itemsRaw
    .map((raw, index) => {
      const item = asObject(raw, `layanan.items[${index}]`);
      const entriesRaw = Array.isArray(item.entries) ? item.entries : [];
      return {
        id: asString(item.id).trim(),
        title: asString(item.title).trim(),
        schedule: asString(item.schedule).trim(),
        entries: entriesRaw
          .map((entryRaw, entryIndex) => {
            const entry = asObject(entryRaw, `layanan.items[${index}].entries[${entryIndex}]`);
            return { label: asString(entry.label).trim(), value: asString(entry.value).trim() };
          })
          .filter((entry) => entry.label || entry.value),
      };
    })
    .filter((item) => item.id || item.title);
  return { note: asString(obj.note).trim(), items };
}

export function validateAndNormalizeConfig(input: unknown): ConfigValidation {
  try {
    const root = asObject(input, 'Config');
    const warnings: string[] = [];

    const adminRaw = root.admin && typeof root.admin === 'object' && !Array.isArray(root.admin)
      ? (root.admin as Record<string, unknown>) : {};
    const siteRaw = root.site && typeof root.site === 'object' && !Array.isArray(root.site)
      ? (root.site as Record<string, unknown>) : {};
    const contactRaw = root.contact && typeof root.contact === 'object' && !Array.isArray(root.contact)
      ? (root.contact as Record<string, unknown>) : {};
    const annRaw = asObject(root.announcement, 'announcement');
    const recruitmentRaw = root.recruitment && typeof root.recruitment === 'object' && !Array.isArray(root.recruitment)
      ? (root.recruitment as Record<string, unknown>) : {};
    const scheduleRaw = root.schedule && typeof root.schedule === 'object' && !Array.isArray(root.schedule)
      ? (root.schedule as Record<string, unknown>) : {};
    const orientationRaw = scheduleRaw.orientation && typeof scheduleRaw.orientation === 'object' && !Array.isArray(scheduleRaw.orientation)
      ? (scheduleRaw.orientation as Record<string, unknown>) : {};
    const picRaw = scheduleRaw.pic && typeof scheduleRaw.pic === 'object' && !Array.isArray(scheduleRaw.pic)
      ? (scheduleRaw.pic as Record<string, unknown>) : {};

    const { participants, warnings: pw } = normalizeParticipants(root.participants);
    warnings.push(...pw);

    const config: SiteConfig = {
      admin: { pin: asString(adminRaw.pin).trim() },
      site: {
        name: asString(siteRaw.name).trim(),
        unit: asString(siteRaw.unit).trim(),
        school: asString(siteRaw.school).trim(),
        motto: asString(siteRaw.motto).trim(),
        year: asString(siteRaw.year).trim(),
      },
      contact: {
        instagram: asString(contactRaw.instagram).trim(),
        instagramUrl: sanitizeHttpUrl(contactRaw.instagramUrl),
        tiktok: asString(contactRaw.tiktok).trim(),
        tiktokUrl: sanitizeHttpUrl(contactRaw.tiktokUrl),
        email: asString(contactRaw.email).trim(),
        address: asString(contactRaw.address).trim(),
        school: asString(contactRaw.school).trim(),
      },
      announcement: {
        status: normalizeAnnouncementStatus(annRaw.status),
        title: asString(annRaw.title).trim(),
        note: asString(annRaw.note).trim(),
        countdownSeconds: normalizeCountdownSeconds(annRaw.countdownSeconds),
        whatsappGroupUrl: sanitizeHttpUrl(annRaw.whatsappGroupUrl),
        closedMessage: asString(annRaw.closedMessage).trim(),
        publishAt: normalizePublishAt(annRaw.publishAt),
      },
      correctionNote: asString(root.correctionNote).trim(),
      recruitment: {
        title: asString(recruitmentRaw.title).trim(),
        intro: asString(recruitmentRaw.intro).trim(),
        requirements: normalizeStringArray(recruitmentRaw.requirements),
        stages: normalizeStages(recruitmentRaw.stages),
        timeline: normalizeTimeline(recruitmentRaw.timeline),
        notes: normalizeStringArray(recruitmentRaw.notes),
      },
      faq: normalizeFaq(root.faq),
      schedule: {
        welcomeTitle: asString(scheduleRaw.welcomeTitle).trim(),
        welcomeLead: asString(scheduleRaw.welcomeLead).trim(),
        orientation: {
          title: asString(orientationRaw.title).trim(),
          date: asString(orientationRaw.date).trim(),
          time: asString(orientationRaw.time).trim(),
          location: asString(orientationRaw.location).trim(),
          note: asString(orientationRaw.note).trim(),
        },
        dressCode: normalizeStringArray(scheduleRaw.dressCode),
        itemsToBring: normalizeStringArray(scheduleRaw.itemsToBring),
        pic: {
          name: asString(picRaw.name).trim(),
          contact: asString(picRaw.contact).trim(),
        },
        notes: normalizeStringArray(scheduleRaw.notes),
      },
      participants,
      layanan: normalizeLayanan(root.layanan),
    };

    return { ok: true, config, warnings };
  } catch (err) {
    return { ok: false, errors: [err instanceof Error ? err.message : 'Config tidak valid.'] };
  }
}

export function safeStorageGet(storage: Pick<Storage, 'getItem'> | undefined, key: string): string | null {
  if (!storage) return null;
  try { return storage.getItem(key); } catch { return null; }
}

export function safeStorageSet(storage: Pick<Storage, 'setItem'> | undefined, key: string, value: string): { ok: true } | { ok: false; error: string } {
  if (!storage) return { ok: false, error: 'Storage tidak tersedia.' };
  try {
    storage.setItem(key, value);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal menyimpan ke storage lokal.' };
  }
}

export function safeStorageRemove(storage: Pick<Storage, 'removeItem'> | undefined, key: string): { ok: true } | { ok: false; error: string } {
  if (!storage) return { ok: false, error: 'Storage tidak tersedia.' };
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal menghapus storage lokal.' };
  }
}

export function readSnapshots(storage?: Pick<Storage, 'getItem'>): ConfigSnapshot[] {
  const raw = safeStorageGet(storage, SNAPSHOT_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is ConfigSnapshot => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
      const s = item as Record<string, unknown>;
      return typeof s.v === 'number' && typeof s.at === 'string' && typeof s.reason === 'string' && !!s.config && typeof s.config === 'object';
    });
  } catch {
    return [];
  }
}

export function writeSnapshots(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined, snapshots: ConfigSnapshot[]): { ok: true } | { ok: false; error: string } {
  return safeStorageSet(storage, SNAPSHOT_KEY, JSON.stringify(snapshots.slice(-SNAPSHOT_LIMIT)));
}

export function createSnapshot(
  config: SiteConfig,
  reason: string,
  now = Date.now(),
  audit?: AuditSnapshotEntry[]
): ConfigSnapshot {
  return {
    v: SNAPSHOT_VERSION,
    at: new Date(now).toISOString(),
    reason: reason.trim() || 'snapshot',
    config: JSON.parse(JSON.stringify(config)) as SiteConfig,
    audit: Array.isArray(audit) ? JSON.parse(JSON.stringify(audit)) as AuditSnapshotEntry[] : undefined,
  };
}

export function pushSnapshot(
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined,
  config: SiteConfig,
  reason: string,
  now = Date.now(),
  audit?: AuditSnapshotEntry[]
): { ok: true; snapshots: ConfigSnapshot[] } | { ok: false; error: string } {
  const current = readSnapshots(storage);
  const next = [...current, createSnapshot(config, reason, now, audit)].slice(-SNAPSHOT_LIMIT);
  const saved = writeSnapshots(storage, next);
  if (!saved.ok) return saved;
  return { ok: true, snapshots: next };
}

export function restoreLatestSnapshot(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | undefined
): { ok: true; config: SiteConfig; snapshot: ConfigSnapshot; snapshots: ConfigSnapshot[] } | { ok: false; error: string } {
  const snapshots = readSnapshots(storage);
  const snapshot = snapshots[snapshots.length - 1];
  if (!snapshot) return { ok: false, error: 'Belum ada snapshot lokal untuk dipulihkan.' };
  const validated = validateAndNormalizeConfig(snapshot.config);
  if (!validated.ok) return { ok: false, error: `Snapshot rusak: ${validated.errors[0]}` };

  const previous = safeStorageGet(storage, CONFIG_KEY);
  const saved = safeStorageSet(storage, CONFIG_KEY, JSON.stringify(validated.config));
  if (!saved.ok) {
    // rollback: kembalikan config lama bila ada
    if (previous !== null) safeStorageSet(storage, CONFIG_KEY, previous);
    return { ok: false, error: `Gagal restore snapshot: ${saved.error}` };
  }

  // restore audit jika ada; gagal audit tidak merusak config yang sudah valid
  if (Array.isArray(snapshot.audit)) {
    safeStorageSet(storage, AUDIT_KEY, JSON.stringify(snapshot.audit.slice(-200)));
  }
  return { ok: true, config: validated.config, snapshot, snapshots };
}

export function safeSaveConfig(
  storage: Pick<Storage, 'setItem'> | undefined,
  config: SiteConfig
): { ok: true } | { ok: false; error: string } {
  const validated = validateAndNormalizeConfig(config);
  if (!validated.ok) return { ok: false, error: `Konfigurasi tidak valid: ${validated.errors.join(', ')}` };
  return safeStorageSet(storage, CONFIG_KEY, JSON.stringify(validated.config));
}

export function safeResetConfig(
  storage: Pick<Storage, 'removeItem'> | undefined
): { ok: true } | { ok: false; error: string } {
  return safeStorageRemove(storage, CONFIG_KEY);
}

export function analyzeCsvImport(
  rows: Array<{ nama: string; kelas: string; status: string }>,
  existingParticipants: Record<string, string> | undefined
): CsvImportAnalysis {
  const existing = existingParticipants || {};
  const seen = new Set<string>();
  const uniqueRows: CsvImportAnalysis['uniqueRows'] = [];
  const duplicatesInFile: string[] = [];
  const overwriteKeys: string[] = [];

  for (const row of rows) {
    const nama = String(row.nama || '').trim();
    const kelas = String(row.kelas || '').trim();
    const status = normalizeStatus(row.status);
    if (!nama || !kelas || (status !== 'Lolos' && status !== 'Tidak Lolos')) {
      continue;
    }
    const key = makeParticipantKey(nama, kelas);
    if (seen.has(key)) {
      duplicatesInFile.push(key);
      // keep last occurrence by replacing
      const idx = uniqueRows.findIndex((r) => r.key === key);
      if (idx >= 0) uniqueRows[idx] = { nama, kelas, status, key };
      continue;
    }
    seen.add(key);
    if (Object.prototype.hasOwnProperty.call(existing, key)) overwriteKeys.push(key);
    uniqueRows.push({ nama, kelas, status, key });
  }

  return { uniqueRows, duplicatesInFile, overwriteKeys, errors: [] };
}

export type ConfirmFallbackResult = { confirmed: boolean; usedFallback: boolean; unsupported: boolean };

export function resolveConfirmFallback(
  hasDialog: boolean,
  message: string,
  confirmFn?: ((msg: string) => boolean) | null
): ConfirmFallbackResult {
  if (hasDialog) return { confirmed: false, usedFallback: false, unsupported: false };
  if (typeof confirmFn === 'function') {
    return { confirmed: !!confirmFn(message), usedFallback: true, unsupported: false };
  }
  return { confirmed: false, usedFallback: false, unsupported: true };
}
