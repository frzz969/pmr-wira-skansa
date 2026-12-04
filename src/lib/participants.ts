export type ParticipantStatus = 'Lolos' | 'Tidak Lolos' | string;

export function makeParticipantKey(nama: string, kelas: string): string {
  return `${nama.trim()}|${kelas.trim()}`;
}

export function normalizeStatus(value: unknown): ParticipantStatus | '' {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'lolos' || v === 'pass' || v === 'diterima') return 'Lolos';
  if (v === 'tidak lolos' || v === 'tidak' || v === 'fail') return 'Tidak Lolos';
  return '';
}

export type LookupResult =
  | { found: true; status: 'Lolos' | 'Tidak Lolos' }
  | { found: false };

export function lookupParticipant(
  participants: Record<string, string> | undefined,
  nama: string,
  kelas: string
): LookupResult {
  if (!participants) return { found: false };
  const raw = participants[makeParticipantKey(nama, kelas)];
  const status = normalizeStatus(raw);
  if (status === 'Lolos' || status === 'Tidak Lolos') return { found: true, status };
  return { found: false };
}

export type PublishState = 'closed' | 'scheduled' | 'published';

export function getPublishState(
  announcement: { status?: string; publishAt?: string } | undefined,
  now: number = Date.now()
): PublishState {
  const a = announcement || {};
  if (a.status === 'closed') return 'closed';
  if (!a.publishAt) return a.status === 'open' ? 'published' : 'closed';
  const t = new Date(a.publishAt).getTime();
  if (Number.isNaN(t)) return a.status === 'open' ? 'published' : 'closed';
  return now >= t ? 'published' : 'scheduled';
}

export function isPublished(
  announcement: { status?: string; publishAt?: string } | undefined,
  now: number = Date.now()
): boolean {
  return getPublishState(announcement, now) === 'published';
}

export function normalizeCountdown(value: unknown, fallback = 3): number {
  if (typeof value === 'string' && !value.trim()) return fallback;
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, 10);
}

export type AdvanceState = 'unchanged' | 'advanced' | 'postponed';

export function advancePublishAt(
  current: string | undefined,
  action: 'publish-now' | 'advance' | 'postpone',
  stepMs: number,
  now: number = Date.now()
): { publishAt: string; changed: AdvanceState } {
  const base = current && !Number.isNaN(new Date(current).getTime())
    ? new Date(current).getTime()
    : now;
  if (action === 'publish-now') {
    return { publishAt: new Date(now).toISOString(), changed: base > now ? 'advanced' : 'unchanged' };
  }
  const delta = action === 'advance' ? -Math.abs(stepMs) : Math.abs(stepMs);
  const next = base + delta;
  return {
    publishAt: new Date(next).toISOString(),
    changed: delta < 0 ? 'advanced' : 'postponed',
  };
}

export type FaqItem = { q: string; a: string };

export function filterFaq(items: FaqItem[] | undefined, query: string): FaqItem[] {
  const list = Array.isArray(items) ? items : [];
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((item) => (
    item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
  ));
}

export type CsvResult = {
  rows: Array<{ nama: string; kelas: string; status: string }>;
  errors: string[];
};

export function splitCSVLine(line: string): string[] {
  const semi = line.indexOf(';');
  const comma = line.indexOf(',');
  const delim = semi >= 0 && (comma < 0 || semi < comma) ? ';' : ',';
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === delim && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim().replace(/^"|"$/g, '').trim());
}

/** Count participants by normalized status for local summary panels. */
export function countByStatus(participants: Record<string, string> | undefined): {
  total: number;
  lolos: number;
  tidakLolos: number;
} {
  const entries = Object.values(participants || {});
  return {
    total: entries.length,
    lolos: entries.filter((v) => normalizeStatus(v) === 'Lolos').length,
    tidakLolos: entries.filter((v) => normalizeStatus(v) === 'Tidak Lolos').length,
  };
}

/** Build the local audit summary label from a real count. */
export function auditSummaryLabel(count: number): string {
  return count === 1 ? '1 catatan lokal' : `${count} catatan lokal`;
}

export function parseCSV(text: string): CsvResult {
  const lines = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
    .filter((l) => l.trim());
  if (!lines.length) return { rows: [], errors: ['CSV kosong.'] };
  const first = splitCSVLine(lines[0]).map((x) => x.toLowerCase());
  const hasHeader = first.some((x) => x.includes('nama'));
  const start = hasHeader ? 1 : 0;
  const rows: CsvResult['rows'] = [];
  const errors: string[] = [];
  for (let i = start; i < lines.length; i++) {
    const lineNo = i + 1;
    const cols = splitCSVLine(lines[i]);
    const nama = (cols[0] || '').trim();
    const kelas = (cols[1] || '').trim();
    const status = (cols[2] || '').trim();
    const normalized = normalizeStatus(status);
    if (!nama || !kelas || !normalized) {
      errors.push(`Baris ${lineNo}: nama, kelas, dan status valid wajib diisi.`);
      continue;
    }
    rows.push({ nama, kelas, status: normalized });
  }
  return { rows, errors };
}
