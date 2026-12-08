import type { SiteConfig } from './main';
import {
  appendAudit,
  AUDIT_KEY,
  clearSessionInfo,
  countAudit,
  loginHref,
  readSession,
} from '../lib/auth';
import {
  countByStatus,
  getPublishState,
  makeParticipantKey,
  normalizeCountdown,
  normalizeStatus,
  parseCSV,
} from '../lib/participants';
import {
  analyzeCsvImport,
  pushSnapshot,
  readSnapshots,
  resolveConfirmFallback,
  restoreLatestSnapshot,
  safeResetConfig,
  safeSaveConfig,
  sanitizeHttpUrl,
  validateAndNormalizeConfig,
} from '../lib/config';

type AuditEntry = { at: string; action: string; detail: string };
type CsvRow = { nama: string; kelas: string; status: string };

function init(): void {
  const gate = document.getElementById('adminGate');
  const app = document.getElementById('adminApp');
  if (!gate || !app) return;

  const confirmTextEl = document.getElementById('admConfirmText');
  if (confirmTextEl) confirmTextEl.textContent = 'Perubahan disimpan di browser ini; website perlu diperbarui terpisah.';

  const base = document.body.dataset.base || '/';
  if (!readSession(localStorage)) {
    gate.hidden = false;
    app.hidden = true;
    // Redirect langsung ke login agar alur jelas.
    window.location.replace(loginHref(base));
    return;
  }

  gate.hidden = true;
  app.hidden = false;

  let config: SiteConfig = {};
  let pendingCsv: { rows: CsvRow[]; errors: string[] } | null = null;

  const esc = (text: unknown): string => window.PMR.escapeHTML(text);
  const clone = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));
  const byId = <T extends HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;

  function setMsg(id: string, text: string, type?: 'ok' | 'err' | ''): void {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.className = 'admin-status ' + (type || '');
  }

  function toast(text: string, type: 'ok' | 'error' | '' = ''): void {
    const el = document.getElementById('admToast');
    if (!el) return;
    el.textContent = text;
    el.className = 'adm-toast' + (type === 'ok' ? ' is-ok' : type === 'error' ? ' is-error' : '');
    el.hidden = false;
    window.clearTimeout((el as HTMLElement & { _t?: number })._t);
    (el as HTMLElement & { _t?: number })._t = window.setTimeout(() => { el.hidden = true; }, 3200);
  }

  // --- Local-only UI state (NON-config, jangan dipersist ke site-config) ---
  const DIRTY_KEY = 'pmr_admin_dirty_export_v1';

  function readDirty(): boolean {
    try { return localStorage.getItem(DIRTY_KEY) === '1'; } catch { return false; }
  }
  function writeDirty(v: boolean): void {
    try {
      if (v) localStorage.setItem(DIRTY_KEY, '1');
      else localStorage.removeItem(DIRTY_KEY);
    } catch { /* noop */ }
  }
  function markDirty(): void {
    writeDirty(true);
    renderSyncStatus();
    renderReadiness();
    renderNotifications();
  }
  function markSynced(): void {
    writeDirty(false);
    renderSyncStatus();
    renderReadiness();
    renderNotifications();
  }

  function renderSyncStatus(): void {
    const dirty = readDirty();
    const statusEl = document.getElementById('admNewSyncStatus');
    const badgeEl = document.getElementById('admNewSyncBadge');
    const label = dirty
      ? 'Perubahan hanya di browser ini; belum diekspor. Website perlu diperbarui terpisah.'
      : 'Perubahan di browser ini tidak ada yang baru; website perlu diperbarui terpisah.';
    const badge = dirty ? 'Belum diekspor' : 'Website perlu diperbarui terpisah';
    if (statusEl) statusEl.textContent = label;
    if (badgeEl) badgeEl.textContent = badge;
  }

  function getReadinessChecks(): Array<{ ok: boolean; label: string; detail: string }> {
    const a = config.announcement || {};
    const o = (config.schedule || {}).orientation || {};
    const pic = (config.schedule || {}).pic || {};
    const c = config.contact || {};
    const participants = config.participants || {};
    const keys = Object.keys(participants);
    const counts = countByStatus(participants);

    // duplicate/invalid key/status check (derived, read-only)
    const seen = new Set<string>();
    let invalidKeys = 0;
    let duplicateKeys = 0;
    let invalidStatus = 0;
    for (const rawKey of keys) {
      const idx = rawKey.lastIndexOf('|');
      const nama = (idx >= 0 ? rawKey.slice(0, idx) : rawKey).trim();
      const kelas = (idx >= 0 ? rawKey.slice(idx + 1) : '').trim();
      if (!nama || !kelas) invalidKeys++;
      const norm = makeParticipantKey(nama, kelas);
      if (seen.has(norm)) duplicateKeys++;
      seen.add(norm);
      const st = normalizeStatus(participants[rawKey]);
      if (st !== 'Lolos' && st !== 'Tidak Lolos') invalidStatus++;
    }

    const wa = a.whatsappGroupUrl || '';
    const waBad = !!wa && !sanitizeHttpUrl(wa);
    const publishAt = (a.publishAt || '').trim();
    let publishAtInvalid = false;
    if (publishAt) {
      const t = new Date(publishAt).getTime();
      publishAtInvalid = Number.isNaN(t);
    }
    const state = getPublishState(a, Date.now());
    const publishOk = !publishAtInvalid && (a.status === 'open' || a.status === 'closed');

    const checks: Array<{ ok: boolean; label: string; detail: string }> = [];
    checks.push({
      ok: keys.length > 0,
      label: 'Data peserta',
      detail: keys.length > 0
        ? `${counts.total} peserta (${counts.lolos} Lolos, ${counts.tidakLolos} Tidak Lolos).`
        : 'Belum ada peserta. Isi data sebelum publikasi.',
    });
    checks.push({
      ok: invalidKeys === 0 && duplicateKeys === 0 && invalidStatus === 0,
      label: 'Nama, kelas, dan status',
      detail: (invalidKeys === 0 && duplicateKeys === 0 && invalidStatus === 0)
        ? 'Nama, kelas, dan status semua peserta valid.'
        : `Masalah: ${invalidKeys} nama atau kelas belum lengkap, ${duplicateKeys} peserta duplikat, ${invalidStatus} status tidak valid.`,
    });
    checks.push({
      ok: publishOk,
      label: 'Status pengumuman',
      detail: `Status sekarang: ${state === 'published' ? 'Terbit' : state === 'scheduled' ? 'Terjadwal' : 'Tertutup'}. Pengaturan: ${a.status === 'open' ? 'Pengumuman dibuka' : a.status === 'closed' ? 'Pengumuman ditutup' : 'Belum diatur'}.`,
    });
    checks.push({
      ok: !publishAtInvalid && !(a.status === 'open' && !publishAt && state !== 'published'),
      label: 'Jadwal tayang',
      detail: publishAtInvalid
        ? 'Waktu tayang tidak valid. Periksa tanggal dan waktunya.'
        : (publishAt ? `Jadwal tayang: ${fmtDate(publishAt)}.` : (a.status === 'open' ? 'Tanpa jadwal khusus; langsung ikut pengumuman yang dibuka.' : 'Tanpa jadwal khusus; pengumuman tertutup.')),
    });
    checks.push({
      ok: !waBad && !!wa,
      label: 'Link grup WhatsApp',
      detail: waBad ? 'Link grup WhatsApp tidak valid. Periksa alamat webnya.' : (wa ? 'Link grup WhatsApp sudah diisi.' : 'Link grup WhatsApp kosong; peserta lolos tidak mendapat tautan grup.'),
    });
    const jadwalOk = !!(o.date && o.time && o.location);
    checks.push({
      ok: jadwalOk,
      label: 'Jadwal orientasi',
      detail: jadwalOk ? `${o.date} • ${o.time} • ${o.location}` : 'Lengkapi tanggal, waktu, dan lokasi orientasi.',
    });
    const contactOk = !!((pic.name || pic.contact) && (c.instagram || c.tiktok || c.email));
    checks.push({
      ok: contactOk,
      label: 'Kontak pengurus',
      detail: contactOk ? 'Nama atau kontak pengurus, dan Instagram, TikTok, atau email, sudah diisi.' : 'Lengkapi nama atau kontak pengurus, serta Instagram, TikTok, atau email.',
    });
    checks.push({
      ok: !!(config.correctionNote || '').trim(),
      label: 'Catatan koreksi data',
      detail: (config.correctionNote || '').trim() ? 'Catatan koreksi tersedia.' : 'Catatan koreksi kosong (disarankan diisi).',
    });
    return checks;
  }

  function renderReadiness(): void {
    const panel = document.getElementById('admNewReadinessPanel');
    if (!panel) return;
    const list = panel.querySelector('.adm-checklist');
    const note = document.getElementById('admNewReadinessNote');
    const checks = getReadinessChecks();
    if (list) {
      list.innerHTML = checks.map((item) => (
        '<li class="adm-check-item">' +
          '<span class="adm-check-dot" aria-hidden="true"></span>' +
          '<span><strong>' + esc(item.label) + ':</strong> ' + esc(item.detail) +
          ' <span class="adm-check-state">' + (item.ok ? 'Siap' : 'Perlu dicek') + '</span></span>' +
        '</li>'
      )).join('');
    }
    if (note) {
      const notOk = checks.filter((c) => !c.ok).length;
      const dirty = readDirty();
      const parts: string[] = [];
      parts.push(notOk === 0 ? 'Semua cek dasar siap.' : `${notOk} item perlu dicek sebelum perubahan diterapkan ke website.`);
      parts.push(dirty
        ? 'Ada perubahan di browser ini yang belum diekspor; website perlu diperbarui terpisah.'
        : 'Tidak ada perubahan baru di browser ini; website perlu diperbarui terpisah.');
      note.textContent = parts.join(' ');
    }
  }

  function renderNotifications(): void {
    const wrap = document.getElementById('admNewNotifications');
    if (!wrap) return;
    const a = config.announcement || {};
    const o = (config.schedule || {}).orientation || {};
    const c = config.contact || {};
    const counts = countByStatus(config.participants);
    const dirty = readDirty();
    const state = getPublishState(a, Date.now());
    const notes: Array<{ level: 'warn' | 'info' | 'ok'; text: string }> = [];

    if (dirty) notes.push({ level: 'warn', text: 'Ada perubahan di browser ini yang belum diekspor. Ekspor JSON, lalu perbarui website secara terpisah.' });
    if (counts.total === 0) notes.push({ level: 'warn', text: 'Data peserta masih kosong.' });
    if (!a.whatsappGroupUrl) notes.push({ level: 'info', text: 'Link grup WhatsApp belum diisi (peserta lolos tidak mendapat tautan).' });
    if (!o.date || !o.time || !o.location) notes.push({ level: 'info', text: 'Jadwal orientasi belum lengkap (tanggal, waktu, atau lokasi).' });
    if (state === 'scheduled' && !a.publishAt) notes.push({ level: 'warn', text: 'Status terjadwal, tetapi waktu tayang belum diisi.' });
    if (state === 'published') notes.push({ level: 'ok', text: 'Pengumuman di browser ini berstatus terbit; website perlu diperbarui terpisah.' });
    if (!(c.instagram || c.tiktok || c.email)) notes.push({ level: 'info', text: 'Instagram, TikTok, atau email belum diisi.' });
    if (!(config.correctionNote || '').trim()) notes.push({ level: 'info', text: 'Catatan koreksi data belum diisi.' });

    if (!notes.length) {
      notes.push({ level: 'ok', text: 'Tidak ada notifikasi penting. Cek riwayat aktivitas untuk detail aksi terakhir.' });
    }

    const badgeLabel = (level: 'warn' | 'info' | 'ok') => level === 'warn' ? 'Perlu' : level === 'ok' ? 'Siap' : 'Info';
    wrap.innerHTML = notes.slice(0, 6).map((n) => (
      '<div class="adm-notif-item">' +
        '<span class="adm-notif-badge">' + esc(badgeLabel(n.level)) + '</span>' +
        '<p>' + esc(n.text) + '</p>' +
      '</div>'
    )).join('');
  }

  function formatParticipantKey(key: string): string {
    const value = String(key || '');
    const idx = value.lastIndexOf('|');
    if (idx < 0) return value;
    const nama = value.slice(0, idx).trim();
    const kelas = value.slice(idx + 1).trim();
    return kelas ? `${nama} (${kelas})` : nama;
  }

  function humanizeAuditAction(action: string): string {
    const labels: Record<string, string> = {
      'hapus-peserta': 'Hapus peserta',
      'simpan-pengumuman': 'Simpan pengumuman',
      'simpan-jadwal': 'Simpan jadwal dan kontak',
      'simpan-peserta': 'Simpan peserta',
      'import-csv': 'Impor CSV',
      'export-json': 'Ekspor JSON',
      'import-json': 'Impor JSON',
      'restore-snapshot': 'Pulihkan cadangan lokal',
      reset: 'Reset data lokal',
      'login-ui': 'Masuk admin',
      'logout-ui': 'Keluar admin',
    };
    return labels[String(action || '')] || 'Aktivitas tercatat';
  }

  function humanizeSnapshotReason(reason: string): string {
    const labels: Record<string, string> = {
      'before-delete-participant': 'Sebelum hapus peserta',
      'before-save-schedule': 'Sebelum simpan jadwal dan kontak',
      'before-save-participant': 'Sebelum simpan peserta',
      'before-overwrite-participant': 'Sebelum menimpa peserta',
      'before-import-csv': 'Sebelum impor CSV',
      'before-import-json': 'Sebelum impor JSON',
      'before-reset': 'Sebelum reset data lokal',
      'before-clear-audit': 'Sebelum bersihkan riwayat',
    };
    return labels[String(reason || '')] || 'Cadangan tercatat';
  }

  function scrubRenderedCopy(text: string): string {
    return String(text || '')
      .replace(/Format Nama\|Kelas/gi, 'nama, kelas, dan status')
      .replace(/\bNama\|Kelas\b/g, 'nama / kelas')
      .replace(/\blocalStorage\b/gi, 'penyimpanan di browser ini')
      .replace(/\bstorage\b/gi, 'penyimpanan di browser ini')
      .replace(/\bpublishAt\b/g, 'waktu tayang')
      .replace(/\bsnapshot lokal\b/gi, 'cadangan lokal')
      .replace(/\bsnapshot\b/gi, 'cadangan lokal')
      .replace(/\bconfig lokal\b/gi, 'pengaturan di browser ini')
      .replace(/\bconfig\b/gi, 'pengaturan')
      .replace(/\bkonfigurasi\b/gi, 'pengaturan')
      .replace(/\brepo\b/gi, 'website')
      .replace(/\[OK\]/g, 'Siap')
      .replace(/\[Perlu cek\]/g, 'Perlu dicek')
      .replace(/—/g, ',');
  }

  function humanizeAuditDetail(action: string, detail: string): string {
    const raw = String(detail || '');
    if (action === 'hapus-peserta') return scrubRenderedCopy(formatParticipantKey(raw));
    if (action === 'simpan-pengumuman') {
      const splitAt = raw.indexOf(' @ ');
      const setting = splitAt >= 0 ? raw.slice(0, splitAt) : raw;
      const scheduledAt = splitAt >= 0 ? raw.slice(splitAt + 3) : '';
      const settingLabel = setting === 'open' ? 'Pengumuman dibuka' : setting === 'closed' ? 'Pengumuman ditutup' : scrubRenderedCopy(setting || 'Pengaturan disimpan');
      return settingLabel + (scheduledAt ? `; jadwal tayang ${fmtDate(scheduledAt)}` : '; tanpa jadwal khusus');
    }
    if (action === 'simpan-peserta') {
      const overwritten = raw.includes('(overwrite)');
      const withoutFlag = raw.replace('(overwrite)', '').trim();
      const splitAt = withoutFlag.lastIndexOf(' -> ');
      if (splitAt < 0) return scrubRenderedCopy(withoutFlag);
      const key = formatParticipantKey(withoutFlag.slice(0, splitAt));
      const status = withoutFlag.slice(splitAt + 4).trim();
      return `${key}: ${status}${overwritten ? '; data lama ditimpa' : ''}`;
    }
    if (action === 'simpan-jadwal') return 'Jadwal, kontak pengurus, dan kontak sosial';
    if (action === 'import-csv') {
      return raw
        .replace(/(\d+) unik/g, '$1 baris unik')
        .replace(/(\d+) ditolak/g, '$1 baris ditolak')
        .replace(/(\d+) duplikat file/g, '$1 baris duplikat di file')
        .replace(/(\d+) overwrite/g, '$1 baris menimpa data yang sudah ada');
    }
    if (action === 'export-json') return 'File JSON pengaturan';
    if (action === 'reset') return 'Kembali ke pengaturan bawaan website';
    if (action === 'restore-snapshot') {
      const splitAt = raw.lastIndexOf(' @ ');
      const reason = splitAt >= 0 ? raw.slice(0, splitAt) : raw;
      const at = splitAt >= 0 ? raw.slice(splitAt + 3) : '';
      return [humanizeSnapshotReason(reason), at ? fmtDate(at) : ''].filter(Boolean).join('; ');
    }
    if (action === 'login-ui' || action === 'logout-ui') return 'Sesi admin di browser ini';
    return scrubRenderedCopy(raw);
  }

  function fmtRecentDate(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const diffMs = Date.now() - d.getTime();
    if (diffMs < -60000) return fmtDate(iso);
    if (diffMs < 45000) return 'baru saja';
    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 2) return '1 menit lalu';
    if (minutes < 60) return `${minutes} menit lalu`;
    const hours = Math.floor(minutes / 60);
    if (hours === 1) return '1 jam lalu';
    if (hours < 24) return `${hours} jam lalu`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'kemarin';
    if (days < 7) return `${days} hari lalu`;
    return fmtDate(iso);
  }

  function renderRecentActivity(): void {
    const wrap = document.getElementById('admNewRecentActivity');
    if (!wrap) return;
    const items = readAuditList().slice(0, 5);
    if (!items.length) {
      wrap.innerHTML = '<p class="adm-empty-hint">Belum ada aktivitas lokal. Aksi admin akan muncul di sini.</p>';
      return;
    }
    wrap.innerHTML = '<ul class="adm-recent-list">' + items.map((it) => {
      const detail = humanizeAuditDetail(it.action, it.detail);
      return '<li class="adm-recent-item">' +
        '<span class="adm-recent-time">' + esc(fmtRecentDate(it.at)) + '</span>' +
        '<span class="adm-recent-action"><strong>' + esc(humanizeAuditAction(it.action)) + '</strong>' + (detail ? ': ' + esc(detail) : '') + '</span>' +
      '</li>';
    }).join('') + '</ul>';
  }

  function renderPeriodCard(): void {
    const title = document.getElementById('admNewPeriodTitle');
    const detail = document.getElementById('admNewPeriodDetail');
    if (!title && !detail) return;
    const a = config.announcement || {};
    const state = getPublishState(a, Date.now());
    const year = (config.site && config.site.year) ? String(config.site.year) : 'Tahun berjalan';
    const label = state === 'published' ? 'Periode aktif (terbit)' : state === 'scheduled' ? 'Periode terjadwal' : 'Periode tertutup';
    const detailText = a.publishAt
      ? `T.A. ${year}. Jadwal tayang: ${fmtDate(a.publishAt)}.`
      : `T.A. ${year}. Belum ada jadwal khusus; ${a.status === 'open' ? 'pengumuman mengikuti pengaturan Buka.' : 'pengumuman tertutup.'}`;
    if (title) title.textContent = label;
    if (detail) detail.textContent = detailText;
  }

  function renderParticipantPreview(): void {
    const frame = document.getElementById('admNewPreviewFrame');
    if (!frame) return;
    const a = config.announcement || {};
    const o = (config.schedule || {}).orientation || {};
    const state = getPublishState(a, Date.now());
    const statusLabel = state === 'published' ? 'Terbit / bisa dicek' : state === 'scheduled' ? 'Terjadwal' : 'Tertutup';
    const msg = state === 'closed'
      ? (a.closedMessage || 'Hasil seleksi belum dipublikasikan.')
      : (a.note || 'Peserta dapat mengecek hasil dengan nama dan kelas.');
    const orientationDetails = [o.date, o.time, o.location].filter(Boolean).join(' • ');
    const orient = orientationDetails || 'Jadwal orientasi belum diatur.';
    const school = ((config.site && config.site.school) || '').trim();
    const title = (a.title || 'Cek Hasil Seleksi PMR Wira').trim();
    // preserve frame mode (desktop/mobile) controlled by inline script
    const mode = frame.getAttribute('data-mode') || 'desktop';
    frame.dataset.mode = mode;
    frame.innerHTML =
      '<div class="adm-preview-mock">' +
        '<div class="adm-preview-mock-bar"><span></span><span></span><span></span></div>' +
        '<p class="adm-preview-mock-kicker">Pratinjau halaman cek hasil; bukan hasil peserta</p>' +
        '<p class="adm-preview-mock-title">' + esc(title) + '</p>' +
        '<p class="adm-preview-mock-line"><strong>Status pengumuman:</strong> ' + esc(statusLabel) + '</p>' +
        '<p class="adm-preview-mock-line"><strong>Pesan:</strong> ' + esc(msg) + '</p>' +
        '<p class="adm-preview-mock-line"><strong>Jadwal orientasi:</strong> ' + esc(orient) + '</p>' +
        (school ? '<p class="adm-preview-mock-line"><strong>Sekolah:</strong> ' + esc(school) + '</p>' : '') +
        '<p class="adm-preview-mock-line"><strong>Isian peserta:</strong> Nama lengkap dan kelas diisi peserta; hasil individual tidak disertakan.</p>' +
        '<div class="adm-preview-mock-pill">' + (state === 'published' ? 'Form peserta bisa mengecek hasil' : 'Form peserta belum bisa mengecek hasil') + '</div>' +
        '<p class="adm-preview-mock-line">Pratinjau ini memakai pengaturan di browser ini. Website perlu diperbarui terpisah.</p>' +
      '</div>';
  }

  function renderLocalPanels(): void {
    renderSyncStatus();
    renderReadiness();
    renderNotifications();
    renderRecentActivity();
    renderPeriodCard();
    renderParticipantPreview();
  }

  function readAuditList(): AuditEntry[] {
    try {
      const raw = localStorage.getItem(AUDIT_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as AuditEntry[]).slice(-200).reverse() : [];
    } catch {
      return [];
    }
  }

  function record(action: string, detail: string): void {
    try {
      appendAudit(action, detail, localStorage);
    } catch {
      // audit gagal tidak boleh memblokir aksi utama
    }
  }

  function snapshot(reason: string): boolean {
    const res = pushSnapshot(localStorage, config, reason, Date.now(), readAuditList().reverse());
    if (!res.ok) {
      setMsg('configStatusMsg', `Gagal membuat cadangan lokal: ${scrubRenderedCopy(res.error)}`, 'err');
      toast('Cadangan lokal gagal. Aksi dibatalkan.', 'error');
      return false;
    }
    return true;
  }

  function persistConfigOrFail(okMsg: string, statusId = 'configStatusMsg'): boolean {
    const saved = safeSaveConfig(localStorage, config);
    if (!saved.ok) {
      setMsg(statusId, `Gagal menyimpan perubahan di browser ini: ${scrubRenderedCopy(saved.error)}`, 'err');
      toast('Gagal menyimpan perubahan di browser ini.', 'error');
      return false;
    }
    renderAudit();
    updateSummary();
    if (okMsg) {
      setMsg(statusId, okMsg, 'ok');
    }
    return true;
  }

  function fmtDate(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  }

  function toLocalInputValue(value?: string): string {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function fromLocalInputValue(value: string): string {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString();
  }

  function participantsToRows(participants: Record<string, string> | undefined) {
    return Object.keys(participants || {}).map((key) => {
      const idx = key.lastIndexOf('|');
      const nama = idx >= 0 ? key.slice(0, idx) : key;
      const kelas = idx >= 0 ? key.slice(idx + 1) : '';
      return { nama, kelas, status: normalizeStatus((participants || {})[key]) || String((participants || {})[key] || '') };
    }).sort((a, b) => (a.nama + a.kelas).localeCompare(b.nama + b.kelas, 'id'));
  }

  function validateConfig(value: unknown): SiteConfig {
    const result = validateAndNormalizeConfig(value);
    if (!result.ok) throw new Error(result.errors[0] || 'Pengaturan tidak valid.');
    if (result.warnings.length) {
      console.warn('[pmr-admin] config warnings:', result.warnings);
    }
    return result.config;
  }

  function askConfirm(title: string, text: string, yesLabel = 'Ya, lanjutkan', danger = true): Promise<boolean> {
    const dialog = byId<HTMLDialogElement>('admConfirmDialog');
    const titleEl = byId<HTMLElement>('admConfirmTitle');
    const textEl = byId<HTMLElement>('admConfirmText');
    const yesBtn = byId<HTMLButtonElement>('admConfirmYes');
    const noBtn = byId<HTMLButtonElement>('admConfirmNo');
    const hasDialog = !!(dialog && titleEl && textEl && yesBtn && noBtn && typeof dialog.showModal === 'function');
    if (!hasDialog) {
      const message = `${title}\n\n${text}\n\nTindakan: ${yesLabel}`;
      const fallback = resolveConfirmFallback(false, message, typeof window.confirm === 'function' ? window.confirm.bind(window) : null);
      if (fallback.unsupported) {
        toast('Konfirmasi tidak tersedia di browser ini. Aksi dibatalkan demi keamanan.', 'error');
        setMsg('configStatusMsg', 'Konfirmasi tidak tersedia. Aksi dibatalkan.', 'err');
      }
      return Promise.resolve(fallback.confirmed);
    }

    const dlg = dialog;
    const yBtn = yesBtn;
    const nBtn = noBtn;

    titleEl.textContent = title;
    textEl.textContent = text;
    yBtn.textContent = yesLabel;
    yBtn.className = 'btn ' + (danger ? 'btn-danger' : 'primary-action');

    return new Promise<boolean>((resolve) => {
      const cleanup = (result: boolean) => {
        yBtn.removeEventListener('click', onYes);
        nBtn.removeEventListener('click', onNo);
        dlg.removeEventListener('cancel', onCancel);
        dlg.close();
        resolve(result);
      };
      const onYes = () => cleanup(true);
      const onNo = () => cleanup(false);
      const onCancel = (e: Event) => { e.preventDefault(); cleanup(false); };
      yBtn.addEventListener('click', onYes);
      nBtn.addEventListener('click', onNo);
      dlg.addEventListener('cancel', onCancel);
      dlg.showModal();
      yBtn.focus();
    });
  }

  function renderSnapshotMeta(): void {
    const el = document.getElementById('snapshotMeta');
    if (!el) return;
    try {
      const snaps = readSnapshots(localStorage);
      if (!snaps.length) { el.textContent = 'Cadangan lokal di browser ini: belum ada.'; return; }
      const last = snaps[snaps.length - 1];
      el.textContent = `Cadangan lokal di browser ini: ${snaps.length} tersimpan. Terakhir: ${fmtDate(last.at)} (${humanizeSnapshotReason(last.reason)}).`;
    } catch {
      el.textContent = 'Cadangan lokal di browser ini: tidak bisa dibaca.';
    }
  }

  function updateSummary(): void {
    const counts = countByStatus(config.participants);
    const p = document.getElementById('admSummaryParticipants');
    const st = document.getElementById('admSummaryStatus');
    const pub = document.getElementById('admSummaryPublish');
    const pubAt = document.getElementById('admSummaryPublishAt');
    const audit = document.getElementById('admSummaryAudit');
    if (p) p.textContent = String(counts.total);
    if (st) st.textContent = counts.lolos + ' Lolos / ' + counts.tidakLolos + ' Tidak Lolos';
    const publishState = getPublishState(config.announcement, Date.now());
    const label = publishState === 'published' ? 'Terbit' : publishState === 'scheduled' ? 'Terjadwal' : 'Tertutup';
    if (pub) pub.textContent = label;
    const at = config.announcement?.publishAt;
    if (pubAt) pubAt.textContent = at ? ('Jadwal tayang: ' + fmtDate(at)) : 'Tanpa jadwal khusus';
    if (audit) audit.textContent = String(countAudit(localStorage));
    renderSnapshotMeta();
    renderLocalPanels();
  }

  function renderAudit(): void {
    const body = document.getElementById('auditBody');
    if (!body) return;
    const items = readAuditList().slice(0, 50);
    if (!items.length) {
      body.innerHTML = '<tr><td colspan="3">Belum ada aktivitas lokal.</td></tr>';
      renderRecentActivity();
      return;
    }
    body.innerHTML = items.map((it) => (
      `<tr><td>${esc(fmtDate(it.at))}</td><td>${esc(humanizeAuditAction(it.action))}</td><td>${esc(humanizeAuditDetail(it.action, it.detail))}</td></tr>`
    )).join('');
    renderRecentActivity();
  }

  function renderParticipants(): void {
    // Full row rebuild only on data changes; filtering toggles `hidden` on existing rows (applyParticipantFilter).
    const rows = participantsToRows(config.participants);
    const body = document.getElementById('participantsBody') as HTMLElement | null;
    if (!body) return;
    body.innerHTML = rows.map((r) => {
      const key = makeParticipantKey(r.nama, r.kelas);
      const status = normalizeStatus(r.status) || r.status;
      const statusClass = status === 'Lolos' ? 'status-pass' : status === 'Tidak Lolos' ? 'status-fail' : '';
      return '<tr data-nama="' + esc(r.nama) + '" data-kelas="' + esc(r.kelas) + '" data-status="' + esc(status) + '">' +
        '<td data-label="Nama">' + esc(r.nama) + '</td>' +
        '<td data-label="Kelas">' + esc(r.kelas) + '</td>' +
        '<td data-label="Status"><span class="' + statusClass + '">' + esc(status) + '</span></td>' +
        '<td data-label="Aksi"><div class="table-actions">' +
          '<button type="button" class="btn btn-secondary small-btn" data-edit="' + esc(key) + '">Edit</button>' +
          '<button type="button" class="btn btn-danger small-btn" data-del="' + esc(key) + '">Hapus</button>' +
        '</div></td>' +
      '</tr>';
    }).join('') + '<tr class="adm-empty-row" hidden><td colspan="4">Tidak ada data.</td></tr>';

    body.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((btnEl) => {
      btnEl.addEventListener('click', () => {
        const key = btnEl.getAttribute('data-edit') || '';
        const idx = key.lastIndexOf('|');
        const nameInput = document.getElementById('pName') as HTMLInputElement | null;
        const classInput = document.getElementById('pClass') as HTMLInputElement | null;
        const statusInput = document.getElementById('pStatus') as HTMLSelectElement | null;
        if (nameInput) nameInput.value = idx >= 0 ? key.slice(0, idx) : key;
        if (classInput) classInput.value = idx >= 0 ? key.slice(idx + 1) : '';
        const raw = (config.participants || {})[key];
        if (statusInput) statusInput.value = normalizeStatus(raw) || 'Lolos';
        setMsg('participantStatusMsg', 'Mode edit: ubah lalu klik Tambah / Update Peserta.', '');
        nameInput?.focus();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((btnEl) => {
      btnEl.addEventListener('click', async () => {
        const key = btnEl.getAttribute('data-del') || '';
        const ok = await askConfirm('Hapus peserta?', `Hapus "${formatParticipantKey(key)}" dari data di browser ini? Cadangan lokal dibuat dulu.`, 'Ya, hapus', true);
        if (!ok) return;
        if (!snapshot('before-delete-participant')) return;
        const before = clone(config);
        if (!config.participants) config.participants = {};
        delete config.participants[key];
        const saved = persistConfig('participantStatusMsg');
        if (!saved) { config = before; renderParticipants(); return; }
        record('hapus-peserta', key);
        markDirty();
        renderParticipants();
        renderAudit();
        updateSummary();
        setMsg('participantStatusMsg', 'Peserta dihapus di browser ini. Website perlu diperbarui terpisah.', 'ok');
        toast('Peserta dihapus.', 'ok');
      });
    });
    applyParticipantFilter();
    updateSummary();
  }

  // Filter existing DOM rows instead of rebuilding the table; static thead/caption untouched.
  function applyParticipantFilter(): void {
    const q = ((document.getElementById('pSearch') as HTMLInputElement | null)?.value || '').trim().toLowerCase();
    const filter = ((document.getElementById('admStatusFilter') as HTMLSelectElement | null)?.value || 'semua').trim();
    const body = document.getElementById('participantsBody');
    if (!body) return;
    let visible = 0;
    body.querySelectorAll<HTMLTableRowElement>('tr[data-nama]').forEach((tr) => {
      const nama = tr.getAttribute('data-nama') || '';
      const kelas = tr.getAttribute('data-kelas') || '';
      const status = tr.getAttribute('data-status') || '';
      const statusNorm = normalizeStatus(status);
      let show = true;
      if (filter !== 'semua' && statusNorm !== filter) show = false;
      if (show && q && !(nama + ' ' + kelas + ' ' + status).toLowerCase().includes(q)) show = false;
      tr.hidden = !show;
      if (show) visible += 1;
    });
    const empty = body.querySelector<HTMLTableRowElement>('.adm-empty-row');
    if (empty) empty.hidden = visible > 0;
  }

  // Sync sidebar aria-current/is-active with location.hash on init + hashchange.
  function syncAriaCurrent(): void {
    const nav = document.querySelector('.adm-sidebar-nav');
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
    if (!links.length) return;
    const hash = window.location.hash || links[0].getAttribute('href') || '';
    links.forEach((a) => {
      const active = a.getAttribute('href') === hash;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    // Mobile nav: jumping to a section closes the open menu.
    closeMobileNav();
  }

  // Mobile nav open/close (labelled trigger; no hover-only access).
  function closeMobileNav(): void {
    const toggle = document.getElementById('admNavToggle');
    const nav = document.querySelector('.adm-sidebar-nav');
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Buka menu admin');
    }
    nav?.classList.remove('is-open');
  }

  function bindMobileNav(): void {
    const toggle = document.getElementById('admNavToggle');
    const nav = document.querySelector('.adm-sidebar-nav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      toggle.setAttribute('aria-label', open ? 'Buka menu admin' : 'Tutup menu admin');
      nav.classList.toggle('is-open', !open);
    });
    // Escape closes the mobile menu and returns focus to the trigger.
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        closeMobileNav();
        toggle.focus();
      }
    });
  }

  function fillForm(): void {
    const a = config.announcement || {};
    const s = config.schedule || {};
    const o = s.orientation || {};
    const pic = s.pic || {};
    const c = config.contact || {};

    const announcementStatus = byId<HTMLSelectElement>('announcementStatus');
    if (announcementStatus) announcementStatus.value = a.status || 'open';
    const publishAt = byId<HTMLInputElement>('publishAt');
    if (publishAt) publishAt.value = toLocalInputValue(a.publishAt);
    const countdownSeconds = byId<HTMLInputElement>('countdownSeconds');
    if (countdownSeconds) countdownSeconds.value = String(normalizeCountdown(a.countdownSeconds));
    const adminPin = byId<HTMLInputElement>('adminPin');
    if (adminPin) adminPin.value = (config.admin && config.admin.pin) || '';
    const waLink = byId<HTMLInputElement>('waLink');
    if (waLink) waLink.value = a.whatsappGroupUrl || '';
    const closedMessage = byId<HTMLTextAreaElement>('closedMessage');
    if (closedMessage) closedMessage.value = a.closedMessage || 'Hasil seleksi belum dipublikasikan. Pantau informasi dari pengurus PMR Wira.';
    const orientDate = byId<HTMLInputElement>('orientDate');
    if (orientDate) orientDate.value = o.date || '';
    const orientTime = byId<HTMLInputElement>('orientTime');
    if (orientTime) orientTime.value = o.time || '';
    const orientLocation = byId<HTMLInputElement>('orientLocation');
    if (orientLocation) orientLocation.value = o.location || '';
    const picName = byId<HTMLInputElement>('picName');
    if (picName) picName.value = pic.name || '';
    const picContact = byId<HTMLInputElement>('picContact');
    if (picContact) picContact.value = pic.contact || '';
    const contactInstagram = byId<HTMLInputElement>('contactInstagram');
    if (contactInstagram) contactInstagram.value = c.instagram || '';
    const tiktokInput = byId<HTMLInputElement>('contactTiktok');
    if (tiktokInput) tiktokInput.value = c.tiktok || '';
    const correctionNote = byId<HTMLTextAreaElement>('correctionNote');
    if (correctionNote) correctionNote.value = config.correctionNote || '';

    renderParticipants();
    renderAudit();
    updateSummary();
  }

  function persistConfig(statusId = 'configStatusMsg'): boolean {
    const saved = safeSaveConfig(localStorage, config);
    if (!saved.ok) {
      setMsg(statusId, `Gagal menyimpan perubahan di browser ini: ${scrubRenderedCopy(saved.error)}`, 'err');
      toast('Gagal menyimpan perubahan di browser ini.', 'error');
      return false;
    }
    renderAudit();
    updateSummary();
    return true;
  }

  function downloadConfig(): void {
    try {
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'site-config.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      record('export-json', 'site-config.json');
      markSynced();
      renderAudit();
      updateSummary();
      setMsg('configStatusMsg', 'File JSON berhasil diekspor dari browser ini. Website perlu diperbarui terpisah; belum ada perubahan website yang terkonfirmasi.', 'ok');
      toast('JSON diekspor.', 'ok');
    } catch (err) {
      setMsg('configStatusMsg', 'Gagal mengekspor JSON.', 'err');
      toast('Ekspor JSON gagal.', 'error');
    }
  }

  function renderCsvPreview(): void {
    const wrap = document.getElementById('csvPreview');
    const meta = document.getElementById('csvPreviewMeta');
    const errorsEl = document.getElementById('csvPreviewErrors');
    const body = document.getElementById('csvPreviewBody');
    if (!wrap || !meta || !errorsEl || !body) return;
    if (!pendingCsv) {
      wrap.hidden = true;
      meta.textContent = '';
      errorsEl.innerHTML = '';
      body.innerHTML = '';
      return;
    }
    const analysis = analyzeCsvImport(pendingCsv.rows, config.participants);
    wrap.hidden = false;
    meta.textContent = `${pendingCsv.rows.length} baris valid, ${pendingCsv.errors.length} baris ditolak, ${analysis.duplicatesInFile.length} baris duplikat di file, ${analysis.overwriteKeys.length} baris akan menimpa data yang sudah ada. Tidak ada perubahan tersimpan sebelum Anda klik Terapkan.`;
    const notes: string[] = [];
    pendingCsv.errors.slice(0, 20).forEach((e) => notes.push(`Baris tidak bisa dipakai: ${e}`));
    analysis.duplicatesInFile.slice(0, 20).forEach((k) => notes.push(`Baris duplikat di file; baris terakhir dipakai: ${formatParticipantKey(k)}`));
    analysis.overwriteKeys.slice(0, 20).forEach((k) => notes.push(`Akan menimpa data yang sudah ada: ${formatParticipantKey(k)}`));
    errorsEl.innerHTML = notes.map((e) => `<li>${esc(e)}</li>`).join('');
    const previewRows = pendingCsv.rows.slice(0, 20);
    body.innerHTML = previewRows.length
      ? previewRows.map((r) => `<tr><td>${esc(r.nama)}</td><td>${esc(r.kelas)}</td><td>${esc(r.status)}</td></tr>`).join('')
      : '<tr><td colspan="3">Tidak ada baris valid.</td></tr>';
  }

  function setupSidebarScrollSpy(): void {
    const nav = document.querySelector<HTMLElement>('.adm-sidebar-nav');
    if (!nav) return;

    const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href]'));
    const sections = links
      .map((link) => {
        const href = (link.getAttribute('href') || '').trim();
        // Hanya dukung scrollspy untuk anchor hash lokal (#section). Route nyata = no-op.
        if (!href.startsWith('#') || href === '#') return null;
        const id = href.slice(1);
        if (!id) return null;
        const el = document.getElementById(id);
        if (!el) return null;
        return { link, el };
      })
      .filter((s): s is { link: HTMLAnchorElement; el: HTMLElement } => !!s);

    if (!sections.length) return;

    const setActive = (id: string): void => {
      const target = `#${id}`;
      for (const s of sections) {
        const active = s.link.getAttribute('href') === target;
        s.link.classList.toggle('is-active', active);
        if (active) s.link.setAttribute('aria-current', 'true');
        else s.link.removeAttribute('aria-current');
      }
    };

    const update = (): void => {
      const probe = window.scrollY + 160;
      let currentId = sections[0].el.id;
      for (const s of sections) {
        if (s.el.offsetTop <= probe) currentId = s.el.id;
      }
      setActive(currentId);
    };

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('hashchange', update);
    update();
  }

  function bindEvents(): void {
    document.getElementById('admToolbarExport')?.addEventListener('click', downloadConfig);
    document.getElementById('exportBtn')?.addEventListener('click', downloadConfig);

    const handleLogout = (): void => {
      record('logout-ui', 'sesi UI lokal ditutup');
      clearSessionInfo(localStorage);
      toast('Sesi di browser ini dihapus.', 'ok');
      window.location.replace(loginHref(base));
    };
    document.getElementById('admLogoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('admSidebarLogoutBtn')?.addEventListener('click', handleLogout);

    document.getElementById('saveAnnouncementBtn')?.addEventListener('click', async () => {
      const statusEl = byId<HTMLSelectElement>('announcementStatus');
      const publishAtEl = byId<HTMLInputElement>('publishAt');
      const countdownEl = byId<HTMLInputElement>('countdownSeconds');
      const waLinkEl = byId<HTMLInputElement>('waLink');
      const closedMessageEl = byId<HTMLTextAreaElement>('closedMessage');
      const pinEl = byId<HTMLInputElement>('adminPin');
      if (!statusEl || !publishAtEl || !countdownEl || !waLinkEl || !closedMessageEl) {
        setMsg('announcementStatusMsg', 'Form pengumuman tidak lengkap di halaman ini.', 'err');
        return;
      }

      const status = statusEl.value;
      const publishAt = fromLocalInputValue(publishAtEl.value);
      const seconds = normalizeCountdown(countdownEl.value);
      const waRaw = waLinkEl.value.trim();
      const wa = sanitizeHttpUrl(waRaw);
      if (waRaw && !wa) {
        setMsg('announcementStatusMsg', 'Link grup WhatsApp tidak valid. Gunakan alamat web yang diawali http:// atau https://.', 'err');
        toast('Link grup WhatsApp tidak valid.', 'error');
        return;
      }
      const ok = await askConfirm(
        'Simpan pengumuman?',
        `Pengumuman: ${status === 'closed' ? 'Tutup' : 'Buka'}. Jadwal tayang: ${publishAt ? fmtDate(publishAt) : 'tanpa jadwal khusus'}. Hitung mundur: ${seconds} detik. Link grup WhatsApp: ${wa || 'Belum diisi'}. Perubahan disimpan hanya di browser ini; website perlu diperbarui terpisah.`,
        'Simpan',
        false
      );
      if (!ok) return;
      const before = clone(config);
      config.announcement = config.announcement || {};
      config.admin = config.admin || {};
      config.announcement.status = status === 'closed' ? 'closed' : 'open';
      config.announcement.publishAt = publishAt;
      config.announcement.countdownSeconds = seconds;
      config.announcement.whatsappGroupUrl = wa;
      config.announcement.closedMessage = closedMessageEl.value.trim();
      const pin = (pinEl?.value || '').trim();
      if (pin) config.admin.pin = pin;
      const saved = persistConfig('announcementStatusMsg');
      if (!saved) { config = before; fillForm(); return; }
      record('simpan-pengumuman', config.announcement.status + (publishAt ? ' @ ' + publishAt : ''));
      markDirty();
      renderAudit();
      updateSummary();
      setMsg('announcementStatusMsg', 'Pengumuman tersimpan hanya di browser ini. Website perlu diperbarui terpisah.', 'ok');
      toast('Pengumuman disimpan.', 'ok');
    });

    document.getElementById('saveScheduleBtn')?.addEventListener('click', async () => {
      const orientDateEl = byId<HTMLInputElement>('orientDate');
      const orientTimeEl = byId<HTMLInputElement>('orientTime');
      const orientLocationEl = byId<HTMLInputElement>('orientLocation');
      const picNameEl = byId<HTMLInputElement>('picName');
      const picContactEl = byId<HTMLInputElement>('picContact');
      const contactInstagramEl = byId<HTMLInputElement>('contactInstagram');
      const correctionNoteEl = byId<HTMLTextAreaElement>('correctionNote');
      const tiktokInput = byId<HTMLInputElement>('contactTiktok');

      if (!orientDateEl || !orientTimeEl || !orientLocationEl || !picNameEl || !picContactEl || !contactInstagramEl || !correctionNoteEl) {
        setMsg('scheduleStatusMsg', 'Form jadwal/kontak tidak lengkap di halaman ini.', 'err');
        return;
      }

      const ok = await askConfirm(
        'Simpan jadwal/kontak?',
        'Perubahan jadwal, kontak pengurus, Instagram, TikTok, dan catatan koreksi akan disimpan hanya di browser ini. Cadangan lokal dibuat dulu agar bisa dikembalikan. Website perlu diperbarui terpisah.',
        'Simpan',
        false
      );
      if (!ok) return;
      if (!snapshot('before-save-schedule')) return;
      const before = clone(config);
      config.schedule = config.schedule || {};
      config.schedule.orientation = config.schedule.orientation || {};
      config.schedule.pic = config.schedule.pic || {};
      config.contact = config.contact || {};
      config.schedule.orientation.date = orientDateEl.value.trim();
      config.schedule.orientation.time = orientTimeEl.value.trim();
      config.schedule.orientation.location = orientLocationEl.value.trim();
      config.schedule.pic.name = picNameEl.value.trim();
      config.schedule.pic.contact = picContactEl.value.trim();
      config.contact.instagram = contactInstagramEl.value.trim();
      if (tiktokInput) config.contact.tiktok = tiktokInput.value.trim();
      config.correctionNote = correctionNoteEl.value.trim();
      const saved = persistConfig('scheduleStatusMsg');
      if (!saved) { config = before; fillForm(); return; }
      record('simpan-jadwal', 'jadwal/kontak');
      markDirty();
      renderAudit();
      updateSummary();
      setMsg('scheduleStatusMsg', 'Jadwal dan kontak tersimpan hanya di browser ini. Website perlu diperbarui terpisah.', 'ok');
      toast('Jadwal/kontak disimpan.', 'ok');
    });

    document.getElementById('saveParticipantBtn')?.addEventListener('click', async () => {
      const nameEl = byId<HTMLInputElement>('pName');
      const classEl = byId<HTMLInputElement>('pClass');
      const statusEl = byId<HTMLSelectElement>('pStatus');
      if (!nameEl || !classEl || !statusEl) {
        setMsg('participantStatusMsg', 'Form peserta tidak lengkap di halaman ini.', 'err');
        return;
      }

      const nama = nameEl.value.trim();
      const kelas = classEl.value.trim();
      const status = normalizeStatus(statusEl.value);
      if (!nama || !kelas) {
        setMsg('participantStatusMsg', 'Nama dan kelas wajib diisi.', 'err');
        toast('Nama dan kelas wajib diisi.', 'error');
        return;
      }
      if (status !== 'Lolos' && status !== 'Tidak Lolos') {
        setMsg('participantStatusMsg', 'Status peserta harus Lolos atau Tidak Lolos.', 'err');
        toast('Status tidak valid.', 'error');
        return;
      }
      const key = makeParticipantKey(nama, kelas);
      const existing = !!(config.participants && Object.prototype.hasOwnProperty.call(config.participants, key));
      if (existing) {
        const prev = normalizeStatus((config.participants || {})[key]) || String((config.participants || {})[key] || '');
        const ok = await askConfirm(
          'Timpa data peserta?',
          `Peserta "${nama} (${kelas})" sudah ada dengan status "${prev}". Data lama akan ditimpa dengan status "${status}". Cadangan lokal dibuat dulu agar bisa dikembalikan.`,
          'Ya, timpa',
          true
        );
        if (!ok) return;
      }
      if (!snapshot(existing ? 'before-overwrite-participant' : 'before-save-participant')) return;
      const before = clone(config);
      config.participants = config.participants || {};
      config.participants[key] = status;
      const saved = persistConfig('participantStatusMsg');
      if (!saved) { config = before; renderParticipants(); return; }
      record('simpan-peserta', key + ' -> ' + status + (existing ? ' (overwrite)' : ''));
      markDirty();
      renderParticipants();
      renderAudit();
      updateSummary();
      setMsg('participantStatusMsg', (existing ? 'Peserta diperbarui: ' : 'Peserta disimpan: ') + nama + ' (' + kelas + ').', 'ok');
      toast(existing ? 'Peserta diperbarui.' : 'Peserta disimpan.', 'ok');
    });

    document.getElementById('clearParticipantBtn')?.addEventListener('click', () => {
      const nameEl = byId<HTMLInputElement>('pName');
      const classEl = byId<HTMLInputElement>('pClass');
      const statusEl = byId<HTMLSelectElement>('pStatus');
      if (nameEl) nameEl.value = '';
      if (classEl) classEl.value = '';
      if (statusEl) statusEl.value = 'Lolos';
      setMsg('participantStatusMsg', 'Form dibersihkan.', '');
    });

    // per-keystroke filtering toggles row visibility; no table rebuild, no updateSummary per keystroke
    document.getElementById('pSearch')?.addEventListener('input', applyParticipantFilter);
    document.getElementById('admStatusFilter')?.addEventListener('change', applyParticipantFilter);

    document.getElementById('csvInput')?.addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        pendingCsv = parseCSV(text);
        renderCsvPreview();
        const analysis = analyzeCsvImport(pendingCsv.rows, config.participants);
        setMsg(
          'participantStatusMsg',
          `Pratinjau CSV siap: ${pendingCsv.rows.length} valid, ${pendingCsv.errors.length} ditolak, ${analysis.duplicatesInFile.length} duplikat di file, ${analysis.overwriteKeys.length} menimpa data yang sudah ada.`,
          pendingCsv.errors.length ? '' : 'ok'
        );
      } catch (err) {
        pendingCsv = null;
        renderCsvPreview();
        setMsg('participantStatusMsg', 'Gagal membaca CSV: ' + scrubRenderedCopy((err as Error).message || 'alasan tidak diketahui'), 'err');
      }
      input.value = '';
    });

    document.getElementById('applyCsvBtn')?.addEventListener('click', async () => {
      if (!pendingCsv) return;
      if (!pendingCsv.rows.length) {
        setMsg('participantStatusMsg', 'Tidak ada baris valid untuk diimpor.', 'err');
        return;
      }
      const analysis = analyzeCsvImport(pendingCsv.rows, config.participants);
      const ok = await askConfirm(
        'Terapkan impor CSV?',
        `${analysis.uniqueRows.length} baris unik akan digabung. ${pendingCsv.errors.length} baris ditolak. ${analysis.duplicatesInFile.length} baris duplikat di file (pakai baris terakhir). ${analysis.overwriteKeys.length} baris akan menimpa data yang sudah ada. Cadangan lokal dibuat dulu. Lanjutkan?`,
        'Terapkan CSV',
        false
      );
      if (!ok) return;
      if (!snapshot('before-import-csv')) return;
      const before = clone(config);
      config.participants = config.participants || {};
      analysis.uniqueRows.forEach((r) => {
        (config.participants as Record<string, string>)[r.key] = r.status;
      });
      const saved = persistConfig('participantStatusMsg');
      if (!saved) { config = before; renderParticipants(); return; }
      record('import-csv', `${analysis.uniqueRows.length} unik, ${pendingCsv.errors.length} ditolak, ${analysis.duplicatesInFile.length} duplikat file, ${analysis.overwriteKeys.length} overwrite`);
      markDirty();
      renderParticipants();
      renderAudit();
      updateSummary();
      setMsg('participantStatusMsg', `Impor CSV selesai: ${analysis.uniqueRows.length} baris diterapkan, ${pendingCsv.errors.length} ditolak, ${analysis.duplicatesInFile.length} duplikat di file, ${analysis.overwriteKeys.length} menimpa data yang sudah ada.`, pendingCsv.errors.length ? '' : 'ok');
      toast('CSV diterapkan di browser ini. Website perlu diperbarui terpisah.', 'ok');
      pendingCsv = null;
      renderCsvPreview();
    });

    document.getElementById('cancelCsvBtn')?.addEventListener('click', () => {
      pendingCsv = null;
      renderCsvPreview();
      setMsg('participantStatusMsg', 'Pratinjau CSV dibatalkan.', '');
    });

    document.getElementById('importInput')?.addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files && input.files[0];
      if (!file) return;
      const before = clone(config);
      try {
        const parsed = validateConfig(JSON.parse(await file.text()) as unknown);
        const count = Object.keys(parsed.participants || {}).length;
        const status = parsed.announcement?.status || '(kosong)';
        const statusLabel = status === 'open' ? 'Buka' : status === 'closed' ? 'Tutup' : 'Belum diatur';
        const ok = await askConfirm(
          'Impor file JSON?',
          `Pratinjau: ${count} peserta, status pengumuman: ${statusLabel}. Ini menimpa pengaturan di browser ini. File JSON tidak dipublikasikan otomatis; website perlu diperbarui terpisah. Cadangan lokal dibuat dulu.`,
          'Impor JSON',
          true
        );
        if (!ok) return;
        if (!snapshot('before-import-json')) return;
        const saved = safeSaveConfig(localStorage, parsed);
        if (!saved.ok) {
          config = before;
          setMsg('configStatusMsg', `Gagal menyimpan data impor di browser ini: ${scrubRenderedCopy(saved.error)}. Pengaturan lama tetap dipakai.`, 'err');
          toast('Impor JSON gagal disimpan.', 'error');
          return;
        }
        config = clone(parsed);
        record('import-json', count + ' peserta');
        markDirty();
        fillForm();
        setMsg('configStatusMsg', 'File JSON diimpor ke browser ini. Belum diekspor; website perlu diperbarui terpisah.', 'ok');
        toast('JSON diimpor.', 'ok');
      } catch (err) {
        config = before;
        setMsg('configStatusMsg', 'Gagal mengimpor JSON: ' + scrubRenderedCopy((err as Error).message || 'alasan tidak diketahui') + '. Pengaturan lama tetap dipakai.', 'err');
        toast('Impor JSON gagal.', 'error');
      }
      input.value = '';
    });

    document.getElementById('restoreSnapshotBtn')?.addEventListener('click', async () => {
      const snaps = readSnapshots(localStorage);
      const last = snaps[snaps.length - 1];
      if (!last) {
        setMsg('configStatusMsg', 'Belum ada cadangan lokal di browser ini untuk dipulihkan.', 'err');
        toast('Belum ada cadangan lokal.', 'error');
        return;
      }
      const ok = await askConfirm(
        'Pulihkan cadangan lokal terakhir?',
        `Cadangan lokal terakhir: ${fmtDate(last.at)} (${humanizeSnapshotReason(last.reason)}). Pengaturan aktif di browser ini akan diganti oleh cadangan ini setelah lolos validasi. Cadangan lama tidak dihapus.`,
        'Pulihkan cadangan',
        true
      );
      if (!ok) return;
      const before = clone(config);
      const restored = restoreLatestSnapshot(localStorage);
      if (!restored.ok) {
        config = before;
        setMsg('configStatusMsg', scrubRenderedCopy(restored.error), 'err');
        toast('Pemulihan cadangan gagal.', 'error');
        return;
      }
      config = clone(restored.config);
      record('restore-snapshot', `${restored.snapshot.reason} @ ${restored.snapshot.at}`);
      markDirty();
      fillForm();
      setMsg('configStatusMsg', `Cadangan lokal dipulihkan: ${humanizeSnapshotReason(restored.snapshot.reason)}. Belum diekspor; website perlu diperbarui terpisah.`, 'ok');
      toast('Cadangan lokal dipulihkan.', 'ok');
    });

    document.getElementById('resetBtn')?.addEventListener('click', async () => {
      const ok = await askConfirm(
        'Reset data lokal?',
        'Perubahan yang disimpan di browser ini akan dihapus dan data kembali ke pengaturan bawaan website. Cadangan lokal dibuat dulu. Perubahan website utama tidak berubah.',
        'Ya, reset lokal',
        true
      );
      if (!ok) return;
      if (!snapshot('before-reset')) return;
      const before = clone(config);
      const removed = safeResetConfig(localStorage);
      if (!removed.ok) {
        setMsg('configStatusMsg', `Gagal reset pengaturan di browser ini: ${scrubRenderedCopy(removed.error)}`, 'err');
        toast('Reset gagal.', 'error');
        return;
      }
      try {
        config = await window.PMR.getDefaultConfig();
      } catch (err) {
        config = before;
        // coba kembalikan override lama agar tidak kosong
        safeSaveConfig(localStorage, before);
        setMsg('configStatusMsg', 'Reset gagal memuat pengaturan bawaan. Pengaturan lama di browser ini dipulihkan.', 'err');
        toast('Reset gagal.', 'error');
        return;
      }
      record('reset', 'kembali ke config default');
      markDirty();
      fillForm();
      setMsg('configStatusMsg', 'Perubahan di browser ini dihapus. Kembali ke pengaturan bawaan website. Belum diekspor; website perlu diperbarui terpisah.', 'ok');
      toast('Data lokal direset.', 'ok');
    });

    document.getElementById('clearAuditBtn')?.addEventListener('click', async () => {
      const ok = await askConfirm(
        'Bersihkan riwayat aktivitas lokal?',
        'Semua catatan aktivitas di browser ini akan dihapus. Data peserta dan pengaturan tidak berubah. Cadangan lokal dibuat dulu.',
        'Bersihkan riwayat',
        true
      );
      if (!ok) return;
      if (!snapshot('before-clear-audit')) return;
      try {
        localStorage.removeItem(AUDIT_KEY);
      } catch (err) {
        setMsg('configStatusMsg', 'Gagal membersihkan riwayat aktivitas lokal.', 'err');
        toast('Gagal membersihkan riwayat aktivitas.', 'error');
        return;
      }
      markDirty();
      renderAudit();
      updateSummary();
      toast('Riwayat aktivitas lokal dibersihkan.', 'ok');
    });
  }

  void (async () => {
    try {
      if (!window.PMR?.getConfig) throw new Error('PMR belum siap');
      const loaded = await window.PMR.getConfig();
      const validated = validateAndNormalizeConfig(loaded);
      config = validated.ok ? validated.config : await window.PMR.getDefaultConfig();
      if (!validated.ok) {
        toast('Pengaturan di browser ini tidak valid. Memakai pengaturan bawaan.', 'error');
      }
    } catch {
      try {
        const def = window.PMR?.getDefaultConfig ? await window.PMR.getDefaultConfig() : ({} as SiteConfig);
        const validated = validateAndNormalizeConfig(def);
        config = validated.ok ? validated.config : (def as SiteConfig);
      } catch {
        config = {} as SiteConfig;
      }
    }
    fillForm();
    setupSidebarScrollSpy();
    bindEvents();
    bindMobileNav();
    syncAriaCurrent();
    window.addEventListener('hashchange', syncAriaCurrent);
  })();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
