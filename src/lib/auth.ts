/**
 * Local UI session helpers.
 *
 * This is a per-browser UI gate, not authentication and not security.
 * The PIN lives in public config and never protects private data.
 */

export const DEFAULT_PIN = 'pmrwira2026';
export const SESSION_KEY = 'pmr_admin_session';
export const SESSION_USER_KEY = 'pmr_admin_session_user';
export const AUDIT_KEY = 'pmr_admin_audit';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 jam, gate UI lokal

export type SessionInfo = { active: boolean; user: string; at: string };

export type AuditEntry = { at: string; action: string; detail: string };

/** Pure PIN check used by the login form and tests. */
export function isValidPin(input: string, expectedPin: string): boolean {
  const typed = String(input ?? '');
  const expected = String(expectedPin ?? '').trim() || DEFAULT_PIN;
  return typed.length > 0 && typed === expected;
}

/** Persist the local UI session flag through an injected storage. */
export function saveSession(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  session: { loggedIn: boolean },
  now: number = Date.now()
): void {
  storage.setItem(SESSION_KEY, session.loggedIn ? '1' : '0');
  if (session.loggedIn) {
    storage.setItem(`${SESSION_KEY}_at`, new Date(now).toISOString());
  } else {
    try { storage.removeItem(`${SESSION_KEY}_at`); } catch { /* noop */ }
  }
}

/** Read the local UI session flag through an injected storage. */
export function isSessionActive(storage: Pick<Storage, 'getItem' | 'removeItem'>, now: number = Date.now()): boolean {
  return readSession(storage, now);
}

/** Remove the local UI session flag through an injected storage. */
export function clearSessionFlag(storage: Pick<Storage, 'removeItem'>): void {
  storage.removeItem(SESSION_KEY);
}

/** Compare a typed PIN with the configured UI PIN. */
export function checkPin(input: unknown, configuredPin?: unknown): boolean {
  const typed = String(input ?? '');
  const expected = String(configuredPin ?? '').trim() || DEFAULT_PIN;
  return typed.length > 0 && typed === expected;
}

/** Read the local UI session flag through an injected storage. Never throws. */
function sessionTimestampMs(at: string | null | undefined): number {
  if (!at) return NaN;
  const t = new Date(at).getTime();
  return Number.isFinite(t) ? t : NaN;
}

export function isSessionExpired(at: string | null | undefined, now: number = Date.now(), ttlMs: number = SESSION_TTL_MS): boolean {
  const ts = sessionTimestampMs(at);
  if (!Number.isFinite(ts)) return false; // legacy session tanpa timestamp: jangan blokir kompatibilitas
  return now - ts > ttlMs;
}

export function readSession(storage: Pick<Storage, 'getItem' | 'removeItem'>, now: number = Date.now()): boolean {
  try {
    if (storage.getItem(SESSION_KEY) !== '1') return false;
    const at = storage.getItem(`${SESSION_KEY}_at`);
    if (at && isSessionExpired(at, now)) {
      try { clearSessionInfo(storage); } catch { /* noop */ }
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Read full local session details, including the display name. */
export function readSessionInfo(storage?: Pick<Storage, 'getItem' | 'removeItem'>, now: number = Date.now()): SessionInfo {
  const store = storage || (typeof localStorage !== 'undefined' ? (localStorage as unknown as Pick<Storage, 'getItem' | 'removeItem'>) : undefined);
  if (!store) return { active: false, user: '', at: '' };
  try {
    if (store.getItem(SESSION_KEY) !== '1') return { active: false, user: '', at: '' };
    const user = store.getItem(SESSION_USER_KEY) || 'Pengurus PMR Wira';
    const at = store.getItem(`${SESSION_KEY}_at`) || '';
    if (at && isSessionExpired(at, now)) {
      clearSessionInfo(store);
      return { active: false, user: '', at: '' };
    }
    return { active: true, user, at };
  } catch {
    return { active: false, user: '', at: '' };
  }
}

/** Write the local UI session. Stores no secret. */
export function writeSession(
  user = 'Pengurus PMR Wira',
  storage?: Pick<Storage, 'setItem'>,
  now: number = Date.now()
): SessionInfo {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const info: SessionInfo = { active: true, user, at: new Date(now).toISOString() };
  if (!store) return info;
  try {
    store.setItem(SESSION_KEY, '1');
    store.setItem(SESSION_USER_KEY, user);
    store.setItem(`${SESSION_KEY}_at`, info.at);
  } catch {
    /* Keep in-memory state even when storage is unavailable. */
  }
  return info;
}

/** Remove the local UI session flag through an injected storage. */
export function clearSession(storage: Pick<Storage, 'removeItem'>): void {
  try {
    storage.removeItem(SESSION_KEY);
  } catch {
    /* Nothing else to clear. */
  }
}

/** Remove all local session keys and details. */
export function clearSessionInfo(storage?: Pick<Storage, 'removeItem'>): void {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!store) return;
  try {
    store.removeItem(SESSION_KEY);
    store.removeItem(SESSION_USER_KEY);
    store.removeItem(`${SESSION_KEY}_at`);
  } catch {
    /* Nothing else to clear. */
  }
}

/** Append one local audit entry. Bounded to the last 200 entries. */
export function appendAudit(
  action: string,
  detail: string,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
  now: number = Date.now()
): AuditEntry[] {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const entry: AuditEntry = { at: new Date(now).toISOString(), action, detail };
  if (!store) return [entry];
  try {
    const raw = store.getItem(AUDIT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list: AuditEntry[] = Array.isArray(parsed) ? parsed as AuditEntry[] : [];
    const next = [...list, entry].slice(-200);
    store.setItem(AUDIT_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [entry];
  }
}

/** Count local audit entries without modifying storage. */
export function countAudit(storage?: Pick<Storage, 'getItem'>): number {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!store) return 0;
  try {
    const raw = store.getItem(AUDIT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

/** Local-only login route derived from the site base. */
export function loginHref(base: string): string {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}login/`;
}

/** Local-only admin route derived from the site base. */
export function adminHref(base: string): string {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}admin/`;
}
