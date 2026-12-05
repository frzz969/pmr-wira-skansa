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
      setMsg('configStatusMsg', `Gagal membuat snapshot: ${res.error}`, 'err');
      toast('Snapshot gagal. Aksi dibatalkan.', 'error');
      return false;
    }
    return true;
  }

  function persistConfigOrFail(okMsg: string, statusId = 'configStatusMsg'): boolean {
    const saved = safeSaveConfig(localStorage, config);
    if (!saved.ok) {
      setMsg(statusId, `Gagal menyimpan config lokal: ${saved.error}`, 'err');
      toast('Gagal menyimpan config lokal.', 'error');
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
    if (!result.ok) throw new Error(result.errors[0] || 'Config tidak valid.');
    if (result.warnings.length) {
      console.warn('[pmr-admin] config warnings:', result.warnings);
    }
    return result.config;
  }

  function askConfirm(title: string, text: string, yesLabel = 'Ya, lanjutkan', danger = true): Promise<boolean> {
    const dialog = document.getElementById('admConfirmDialog') as HTMLDialogElement | null;
    const titleEl = document.getElementById('admConfirmTitle');
    const textEl = document.getElementById('admConfirmText');
    const yesBtn = document.getElementById('admConfirmYes') as HTMLButtonElement | null;
    const noBtn = document.getElementById('admConfirmNo') as HTMLButtonElement | null;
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

    titleEl!.textContent = title;
    textEl!.textContent = text;
    yesBtn!.textContent = yesLabel;
    yesBtn!.className = 'btn ' + (danger ? 'btn-danger' : 'primary-action');

    return new Promise<boolean>((resolve) => {
      const cleanup = (result: boolean) => {
        yesBtn!.removeEventListener('click', onYes);
        noBtn!.removeEventListener('click', onNo);
        dialog!.removeEventListener('cancel', onCancel);
        dialog!.close();
        resolve(result);
      };
      const onYes = () => cleanup(true);
      const onNo = () => cleanup(false);
      const onCancel = (e: Event) => { e.preventDefault(); cleanup(false); };
      yesBtn!.addEventListener('click', onYes);
      noBtn!.addEventListener('click', onNo);
      dialog!.addEventListener('cancel', onCancel);
      dialog!.showModal();
      yesBtn!.focus();
    });
  }

  function renderSnapshotMeta(): void {
    const el = document.getElementById('snapshotMeta');
    if (!el) return;
    try {
      const snaps = readSnapshots(localStorage);
      if (!snaps.length) { el.textContent = 'Snapshot lokal: belum ada.'; return; }
      const last = snaps[snaps.length - 1];
      el.textContent = `Snapshot lokal: ${snaps.length} tersimpan. Terakhir: ${fmtDate(last.at)} (${last.reason}).`;
    } catch {
      el.textContent = 'Snapshot lokal: tidak bisa dibaca.';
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
    if (st) st.textContent = `${counts.lolos} Lolos · ${counts.tidakLolos} Tidak Lolos`;
    const publishState = getPublishState(config.announcement, Date.now());
    const label = publishState === 'published' ? 'Terbit' : publishState === 'scheduled' ? 'Terjadwal' : 'Tertutup';
    if (pub) pub.textContent = label;
    const at = config.announcement?.publishAt;
    if (pubAt) pubAt.textContent = at ? `Jadwal: ${fmtDate(at)}` : 'Tanpa jadwal publish';
    if (audit) audit.textContent = String(countAudit(localStorage));
    renderSnapshotMeta();
  }

  function renderAudit(): void {
    const body = document.getElementById('auditBody');
    if (!body) return;
    const items = readAuditList().slice(0, 50);
    if (!items.length) {
      body.innerHTML = '<tr><td colspan="3">Belum ada aktivitas lokal.</td></tr>';
      return;
    }
    body.innerHTML = items.map((it) => (
      `<tr><td>${esc(fmtDate(it.at))}</td><td>${esc(it.action)}</td><td>${esc(it.detail)}</td></tr>`
    )).join('');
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
        const ok = await askConfirm('Hapus peserta?', `Hapus "${key.replace('|', ' / ')}" dari data lokal browser ini? Snapshot lokal dibuat dulu.`, 'Ya, hapus', true);
        if (!ok) return;
        if (!snapshot('before-delete-participant')) return;
        const before = clone(config);
        if (!config.participants) config.participants = {};
        delete config.participants[key];
        const saved = persistConfig('participantStatusMsg');
        if (!saved) { config = before; renderParticipants(); return; }
        record('hapus-peserta', key);
        renderParticipants();
        renderAudit();
        updateSummary();
        setMsg('participantStatusMsg', 'Peserta dihapus dari config lokal.', 'ok');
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
    (document.getElementById('announcementStatus') as HTMLSelectElement).value = a.status || 'open';
    (document.getElementById('publishAt') as HTMLInputElement).value = toLocalInputValue(a.publishAt);
    (document.getElementById('countdownSeconds') as HTMLInputElement).value = String(normalizeCountdown(a.countdownSeconds));
    (document.getElementById('adminPin') as HTMLInputElement).value = (config.admin && config.admin.pin) || '';
    (document.getElementById('waLink') as HTMLInputElement).value = a.whatsappGroupUrl || '';
    (document.getElementById('closedMessage') as HTMLTextAreaElement).value = a.closedMessage || 'Hasil seleksi belum dipublikasikan. Pantau informasi dari pengurus PMR Wira.';
    (document.getElementById('orientDate') as HTMLInputElement).value = o.date || '';
    (document.getElementById('orientTime') as HTMLInputElement).value = o.time || '';
    (document.getElementById('orientLocation') as HTMLInputElement).value = o.location || '';
    (document.getElementById('picName') as HTMLInputElement).value = pic.name || '';
    (document.getElementById('picContact') as HTMLInputElement).value = pic.contact || '';
    (document.getElementById('contactInstagram') as HTMLInputElement).value = c.instagram || '';
    const tiktokInput = document.getElementById('contactTiktok') as HTMLInputElement | null;
    if (tiktokInput) tiktokInput.value = c.tiktok || '';
    (document.getElementById('correctionNote') as HTMLTextAreaElement).value = config.correctionNote || '';
    renderParticipants();
    renderAudit();
    updateSummary();
  }

  function persistConfig(statusId = 'configStatusMsg'): boolean {
    const saved = safeSaveConfig(localStorage, config);
    if (!saved.ok) {
      setMsg(statusId, `Gagal menyimpan config lokal: ${saved.error}`, 'err');
      toast('Gagal menyimpan config lokal.', 'error');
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
      renderAudit();
      updateSummary();
      setMsg('configStatusMsg', 'Config diexport sebagai site-config.json.', 'ok');
      toast('JSON diexport.', 'ok');
    } catch (err) {
      setMsg('configStatusMsg', 'Gagal export JSON.', 'err');
      toast('Export JSON gagal.', 'error');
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
    meta.textContent = `${pendingCsv.rows.length} baris valid, ${pendingCsv.errors.length} baris ditolak, ${analysis.duplicatesInFile.length} duplikat di file, ${analysis.overwriteKeys.length} akan menimpa data existing. Tidak ada yang disimpan sebelum Anda klik Terapkan.`;
    const notes: string[] = [];
    pendingCsv.errors.slice(0, 20).forEach((e) => notes.push(`Error: ${e}`));
    analysis.duplicatesInFile.slice(0, 20).forEach((k) => notes.push(`Duplikat di file (baris terakhir dipakai): ${k}`));
    analysis.overwriteKeys.slice(0, 20).forEach((k) => notes.push(`Akan menimpa data existing: ${k}`));
    errorsEl.innerHTML = notes.map((e) => `<li>${esc(e)}</li>`).join('');
    const previewRows = pendingCsv.rows.slice(0, 20);
    body.innerHTML = previewRows.length
      ? previewRows.map((r) => `<tr><td>${esc(r.nama)}</td><td>${esc(r.kelas)}</td><td>${esc(r.status)}</td></tr>`).join('')
      : '<tr><td colspan="3">Tidak ada baris valid.</td></tr>';
  }

  function bindEvents(): void {
    document.getElementById('admToolbarExport')?.addEventListener('click', downloadConfig);
    document.getElementById('exportBtn')?.addEventListener('click', downloadConfig);

    document.getElementById('admLogoutBtn')?.addEventListener('click', () => {
      record('logout-ui', 'sesi UI lokal ditutup');
      clearSessionInfo(localStorage);
      toast('Sesi lokal dihapus.', 'ok');
      window.location.replace(loginHref(base));
    });

    document.getElementById('saveAnnouncementBtn')?.addEventListener('click', async () => {
      const status = (document.getElementById('announcementStatus') as HTMLSelectElement).value;
      const publishAt = fromLocalInputValue((document.getElementById('publishAt') as HTMLInputElement).value);
      const seconds = normalizeCountdown((document.getElementById('countdownSeconds') as HTMLInputElement).value);
      const waRaw = (document.getElementById('waLink') as HTMLInputElement).value.trim();
      const wa = sanitizeHttpUrl(waRaw);
      if (waRaw && !wa) {
        setMsg('announcementStatusMsg', 'Link grup WA tidak valid. Gunakan URL http/https.', 'err');
        toast('Link WA tidak valid.', 'error');
        return;
      }
      const ok = await askConfirm(
        'Simpan pengumuman?',
        `Status: ${status}. Publish: ${publishAt ? fmtDate(publishAt) : 'segera'}. Countdown: ${seconds} detik. Link WA: ${wa || '(kosong)'}. Perubahan disimpan hanya di browser ini.`,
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
      config.announcement.closedMessage = (document.getElementById('closedMessage') as HTMLTextAreaElement).value.trim();
      const pin = (document.getElementById('adminPin') as HTMLInputElement).value.trim();
      if (pin) config.admin.pin = pin;
      const saved = persistConfig('announcementStatusMsg');
      if (!saved) { config = before; fillForm(); return; }
      record('simpan-pengumuman', config.announcement.status + (publishAt ? ' @ ' + publishAt : ''));
      setMsg('announcementStatusMsg', 'Pengumuman tersimpan di localStorage browser ini.', 'ok');
      toast('Pengumuman disimpan.', 'ok');
    });

    document.getElementById('saveScheduleBtn')?.addEventListener('click', async () => {
      const ok = await askConfirm(
        'Simpan jadwal/kontak?',
        'Perubahan jadwal, kontak PIC, Instagram, TikTok, dan catatan koreksi akan disimpan ke config lokal browser ini. Snapshot lokal dibuat dulu agar bisa di-undo.',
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
      config.schedule.orientation.date = (document.getElementById('orientDate') as HTMLInputElement).value.trim();
      config.schedule.orientation.time = (document.getElementById('orientTime') as HTMLInputElement).value.trim();
      config.schedule.orientation.location = (document.getElementById('orientLocation') as HTMLInputElement).value.trim();
      config.schedule.pic.name = (document.getElementById('picName') as HTMLInputElement).value.trim();
      config.schedule.pic.contact = (document.getElementById('picContact') as HTMLInputElement).value.trim();
      config.contact.instagram = (document.getElementById('contactInstagram') as HTMLInputElement).value.trim();
      const tiktokInput = document.getElementById('contactTiktok') as HTMLInputElement | null;
      if (tiktokInput) config.contact.tiktok = tiktokInput.value.trim();
      config.correctionNote = (document.getElementById('correctionNote') as HTMLTextAreaElement).value.trim();
      const saved = persistConfig('scheduleStatusMsg');
      if (!saved) { config = before; fillForm(); return; }
      record('simpan-jadwal', 'jadwal/kontak');
      setMsg('scheduleStatusMsg', 'Jadwal/kontak tersimpan di localStorage browser ini.', 'ok');
      toast('Jadwal/kontak disimpan.', 'ok');
    });

    document.getElementById('saveParticipantBtn')?.addEventListener('click', async () => {
      const nama = (document.getElementById('pName') as HTMLInputElement).value.trim();
      const kelas = (document.getElementById('pClass') as HTMLInputElement).value.trim();
      const status = normalizeStatus((document.getElementById('pStatus') as HTMLSelectElement).value);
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
          `Peserta "${nama} (${kelas})" sudah ada dengan status "${prev}". Data lama akan ditimpa dengan status "${status}". Snapshot lokal dibuat dulu agar bisa di-undo.`,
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
      renderParticipants();
      setMsg('participantStatusMsg', (existing ? 'Peserta diperbarui: ' : 'Peserta disimpan: ') + nama + ' (' + kelas + ').', 'ok');
      toast(existing ? 'Peserta diperbarui.' : 'Peserta disimpan.', 'ok');
    });

    document.getElementById('clearParticipantBtn')?.addEventListener('click', () => {
      (document.getElementById('pName') as HTMLInputElement).value = '';
      (document.getElementById('pClass') as HTMLInputElement).value = '';
      (document.getElementById('pStatus') as HTMLSelectElement).value = 'Lolos';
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
          `Pratinjau CSV siap: ${pendingCsv.rows.length} valid, ${pendingCsv.errors.length} ditolak, ${analysis.duplicatesInFile.length} duplikat file, ${analysis.overwriteKeys.length} overwrite existing.`,
          pendingCsv.errors.length ? '' : 'ok'
        );
      } catch (err) {
        pendingCsv = null;
        renderCsvPreview();
        setMsg('participantStatusMsg', 'Gagal baca CSV: ' + ((err as Error).message || 'unknown'), 'err');
      }
      input.value = '';
    });

    document.getElementById('applyCsvBtn')?.addEventListener('click', async () => {
      if (!pendingCsv) return;
      if (!pendingCsv.rows.length) {
        setMsg('participantStatusMsg', 'Tidak ada baris valid untuk diimport.', 'err');
        return;
      }
      const analysis = analyzeCsvImport(pendingCsv.rows, config.participants);
      const ok = await askConfirm(
        'Terapkan import CSV?',
        `${analysis.uniqueRows.length} baris unik akan digabung. ${pendingCsv.errors.length} baris ditolak. ${analysis.duplicatesInFile.length} duplikat di file (pakai baris terakhir). ${analysis.overwriteKeys.length} key akan menimpa data existing. Snapshot lokal dibuat dulu. Lanjutkan?`,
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
      renderParticipants();
      setMsg('participantStatusMsg', `Import CSV selesai: ${analysis.uniqueRows.length} baris diterapkan, ${pendingCsv.errors.length} ditolak, ${analysis.duplicatesInFile.length} duplikat file, ${analysis.overwriteKeys.length} overwrite existing.`, pendingCsv.errors.length ? '' : 'ok');
      toast('CSV diterapkan ke data lokal.', 'ok');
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
        const ok = await askConfirm(
          'Import config JSON?',
          `Pratinjau: ${count} peserta, status pengumuman: ${status}. Ini menimpa config lokal di browser ini. File tidak dipublikasikan otomatis. Snapshot lokal dibuat dulu.`,
          'Import JSON',
          true
        );
        if (!ok) return;
        if (!snapshot('before-import-json')) return;
        const saved = safeSaveConfig(localStorage, parsed);
        if (!saved.ok) {
          config = before;
          setMsg('configStatusMsg', `Gagal menyimpan config import: ${saved.error}. Config lama tetap dipakai.`, 'err');
          toast('Import JSON gagal disimpan.', 'error');
          return;
        }
        config = clone(parsed);
        record('import-json', count + ' peserta');
        fillForm();
        setMsg('configStatusMsg', 'Config JSON diimport ke localStorage.', 'ok');
        toast('JSON diimport.', 'ok');
      } catch (err) {
        config = before;
        setMsg('configStatusMsg', 'Gagal import JSON: ' + ((err as Error).message || 'unknown') + '. Config lama tetap dipakai.', 'err');
        toast('Import JSON gagal.', 'error');
      }
      input.value = '';
    });

    document.getElementById('restoreSnapshotBtn')?.addEventListener('click', async () => {
      const snaps = readSnapshots(localStorage);
      const last = snaps[snaps.length - 1];
      if (!last) {
        setMsg('configStatusMsg', 'Belum ada snapshot lokal untuk dipulihkan.', 'err');
        toast('Belum ada snapshot.', 'error');
        return;
      }
      const ok = await askConfirm(
        'Pulihkan snapshot terakhir?',
        `Snapshot terakhir: ${fmtDate(last.at)} (${last.reason}). Config aktif akan diganti oleh snapshot ini setelah lolos validasi. Snapshot tidak dihapus.`,
        'Pulihkan snapshot',
        true
      );
      if (!ok) return;
      const before = clone(config);
      const restored = restoreLatestSnapshot(localStorage);
      if (!restored.ok) {
        config = before;
        setMsg('configStatusMsg', restored.error, 'err');
        toast('Restore gagal.', 'error');
        return;
      }
      config = clone(restored.config);
      record('restore-snapshot', `${restored.snapshot.reason} @ ${restored.snapshot.at}`);
      fillForm();
      setMsg('configStatusMsg', `Snapshot dipulihkan: ${restored.snapshot.reason}.`, 'ok');
      toast('Snapshot dipulihkan.', 'ok');
    });

    document.getElementById('resetBtn')?.addEventListener('click', async () => {
      const ok = await askConfirm(
        'Reset data lokal?',
        'Override localStorage browser ini akan dihapus. Data kembali ke public/data/site-config.json bawaan. Snapshot lokal dibuat dulu.',
        'Ya, reset lokal',
        true
      );
      if (!ok) return;
      if (!snapshot('before-reset')) return;
      const before = clone(config);
      const removed = safeResetConfig(localStorage);
      if (!removed.ok) {
        setMsg('configStatusMsg', `Gagal reset config lokal: ${removed.error}`, 'err');
        toast('Reset gagal.', 'error');
        return;
      }
      try {
        config = await window.PMR.getDefaultConfig();
      } catch (err) {
        config = before;
        // coba kembalikan override lama agar tidak kosong
        safeSaveConfig(localStorage, before);
        setMsg('configStatusMsg', 'Reset gagal memuat config default. Config lama dipulihkan.', 'err');
        toast('Reset gagal.', 'error');
        return;
      }
      record('reset', 'kembali ke config default');
      fillForm();
      setMsg('configStatusMsg', 'Override lokal dihapus. Kembali ke config default.', 'ok');
      toast('Data lokal direset.', 'ok');
    });

    document.getElementById('clearAuditBtn')?.addEventListener('click', async () => {
      const ok = await askConfirm(
        'Bersihkan audit log lokal?',
        'Semua catatan aktivitas lokal di browser ini akan dihapus. Ini tidak mengubah data peserta/config. Snapshot lokal dibuat dulu.',
        'Bersihkan log',
        true
      );
      if (!ok) return;
      if (!snapshot('before-clear-audit')) return;
      try {
        localStorage.removeItem(AUDIT_KEY);
      } catch (err) {
        setMsg('configStatusMsg', 'Gagal membersihkan audit log lokal.', 'err');
        toast('Gagal membersihkan audit log.', 'error');
        return;
      }
      renderAudit();
      updateSummary();
      toast('Audit log lokal dibersihkan.', 'ok');
    });
  }

  void (async () => {
    try {
      if (!window.PMR?.getConfig) throw new Error('PMR belum siap');
      const loaded = await window.PMR.getConfig();
      const validated = validateAndNormalizeConfig(loaded);
      config = validated.ok ? validated.config : await window.PMR.getDefaultConfig();
      if (!validated.ok) {
        toast('Config lokal tidak valid. Memakai config default.', 'error');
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
    bindEvents();
    bindMobileNav();
    syncAriaCurrent();
    window.addEventListener('hashchange', syncAriaCurrent);
  })();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
