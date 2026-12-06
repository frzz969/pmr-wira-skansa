import type { SiteConfig } from './main';
import { getLang, translate } from './i18n';
import { isPublished as isPublishedNow, lookupParticipant, normalizeCountdown } from '../lib/participants';

type Result = { nama: string; kelas: string; hasil?: string };

function init(): void {
  const formView = document.getElementById('formView');
  const countdownView = document.getElementById('countdownView');
  const resultView = document.getElementById('resultView');
  if (!formView || !countdownView || !resultView) return;

  let config: SiteConfig | null = null;
  let currentResult: Result | null = null;
  let countdownTimer: number | null = null;
  let lastErrorKey: string | null = null;
  let isChecking = false;
  const base = window.PMR?.base || document.body.dataset.base || '/';
  const link = (p: string) => `${base}${p}`;

  function scrollPageTop(): void {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function focusTarget(el: HTMLElement | null, allowScroll = false): void {
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    // allowScroll lets the browser bring the target into view (e.g. returning to the form on mobile).
    if (allowScroll) el.focus();
    else el.focus({ preventScroll: true });
  }

  function setFieldError(input: HTMLInputElement | null, errorEl: HTMLElement | null, message: string | null): void {
    if (!input || !errorEl) return;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      // Build: <span class="field-error-icon"><i>!</i></span><span class="field-error-text">message</span>
      const icon = document.createElement('span');
      icon.className = 'field-error-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '!';
      let text = document.createElement('span');
      text.className = 'field-error-text';
      text.textContent = message;
      // Replace existing content with icon + text
      const existing = errorEl.firstElementChild;
      if (existing && existing.classList?.contains('field-error-icon')) {
        // reuse existing icon, just update text
        text = existing.nextElementSibling as HTMLSpanElement || text;
        text.textContent = message;
      } else {
        errorEl.innerHTML = '';
        errorEl.appendChild(icon);
        errorEl.appendChild(text);
      }
      errorEl.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      errorEl.innerHTML = '';
      errorEl.hidden = true;
    }
  }

  function setChecking(on: boolean): void {
    isChecking = on;
    const btn = document.getElementById('checkButton') as HTMLButtonElement | null;
    if (!btn) return;
    btn.disabled = on;
    btn.classList.toggle('is-loading', on);
    const icon = '<span class="material-symbols-rounded" aria-hidden="true">search</span> ';
    btn.innerHTML = icon + (on ? translate('cek.checking') : translate('cek.submit'));
  }

  function showView(id: string): void {
    [formView, countdownView, resultView].forEach((v) => v?.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
    document.body.classList.toggle('is-result', id === 'resultView');
    scrollPageTop();
  }

  function escapeHTML(text: unknown): string {
    if (window.PMR?.escapeHTML) return window.PMR.escapeHTML(text);
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAnnouncement() {
    return (config && config.announcement) || {};
  }

  function isPublished(): boolean {
    return isPublishedNow(getAnnouncement());
  }

  function formatDateTime(value?: string): string {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleString(getLang() === 'en' ? 'en-GB' : 'id-ID', { dateStyle: 'long', timeStyle: 'short' });
  }

  function showPublishState(): void {
    const box = document.getElementById('publishState');
    if (!box) return;
    const a = getAnnouncement();
    if (a.status === 'closed') {
      box.className = 'notice notice-warn cek-notice';
      box.innerHTML = '<strong>' + escapeHTML(translate('cek.noticeClosedTitle')) + '</strong><p>' + escapeHTML(a.closedMessage || translate('cek.noticeClosedDefault')) + '</p>';
      box.hidden = false;
      return;
    }
    if (a.publishAt && !isPublished()) {
      box.className = 'notice notice-info cek-notice';
      box.innerHTML = '<strong>' + escapeHTML(translate('cek.noticeScheduledTitle')) + '</strong><p>' + translate('cek.noticeScheduledBody', { date: '<strong>' + escapeHTML(formatDateTime(a.publishAt)) + '</strong>' }) + '</p>';
      box.hidden = false;
      return;
    }
    box.hidden = true;
    box.innerHTML = '';
  }

  async function waitForPMR(timeoutMs = 3000): Promise<NonNullable<typeof window.PMR> | null> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (window.PMR?.getConfig) return window.PMR;
      await new Promise((r) => setTimeout(r, 30));
    }
    return window.PMR?.getConfig ? window.PMR : null;
  }

  async function loadData(): Promise<void> {
    try {
      const pmr = await waitForPMR();
      if (!pmr) throw new Error('PMR belum siap');
      config = await pmr.getConfig();
      showPublishState();
    } catch (err) {
      const box = document.getElementById('errorBox');
      if (box) {
        lastErrorKey = 'cek.loadError';
        box.textContent = translate('cek.loadError');
        box.classList.add('show');
      }
      console.error(err);
    }
  }

  function lihatHasil(): void {
    const namaInput = document.getElementById('inputNama') as HTMLInputElement | null;
    const kelasInput = document.getElementById('inputKelas') as HTMLInputElement | null;
    const nama = namaInput?.value.trim() || '';
    const kelas = kelasInput?.value.trim() || '';
    const errorBox = document.getElementById('errorBox') as HTMLElement | null;
    if (!errorBox || isChecking) return;

    const nameErrorEl = document.getElementById('cekNameError') as HTMLElement | null;
    const classErrorEl = document.getElementById('cekClassError') as HTMLElement | null;
    if (!nama || !kelas) {
      setFieldError(namaInput, nameErrorEl, !nama ? translate('cek.errNameRequired') : null);
      setFieldError(kelasInput, classErrorEl, !kelas ? translate('cek.errClassRequired') : null);
      lastErrorKey = 'cek.errorRequired';
      errorBox.textContent = translate('cek.errorRequired');
      errorBox.classList.add('show');
      focusTarget((!nama ? namaInput : kelasInput) as HTMLElement | null);
      return;
    }
    setFieldError(namaInput, nameErrorEl, null);
    setFieldError(kelasInput, classErrorEl, null);
    if (!isPublished()) {
      lastErrorKey = 'cek.errorNotPublished';
      errorBox.textContent = translate('cek.errorNotPublished');
      errorBox.classList.add('show');
      showPublishState();
      focusTarget(errorBox);
      return;
    }
    lastErrorKey = null;
    errorBox.classList.remove('show');
    setChecking(true);

    const lookup = lookupParticipant(config?.participants, nama, kelas);
    currentResult = {
      nama,
      kelas,
      hasil: lookup.found ? lookup.status : undefined,
    };
    if (countdownTimer !== null) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const count = reducedMotion ? 0 : normalizeCountdown(getAnnouncement().countdownSeconds);
    if (count === 0) {
      setChecking(false);
      renderResult();
      showView('resultView');
      focusTarget(document.getElementById('resultPage') as HTMLElement | null);
      return;
    }
    showView('countdownView');
    const live = document.getElementById('resultLive');
    if (live) live.textContent = translate('cek.livePreparing');

    let countdown = count;
    const total = count;
    const box = document.getElementById('countdownBox') as HTMLElement;
    const line = document.querySelector<HTMLElement>('.count-line span');
    box.textContent = String(countdown);
    if (line) {
      line.style.setProperty('--countdown-duration', `${total}s`);
      line.style.animation = 'none';
      // Restart progress bar with the configured total duration.
      void line.offsetWidth;
      line.style.animation = '';
    }
    countdownTimer = window.setInterval(() => {
      countdown--;
      if (countdown > 0) {
        box.textContent = String(countdown);
      } else {
        if (countdownTimer !== null) clearInterval(countdownTimer);
        countdownTimer = null;
        setChecking(false);
        renderResult();
        showView('resultView');
        focusTarget(document.getElementById('resultPage') as HTMLElement | null);
      }
    }, 1000);
  }

  // Shared official announcement renderer: success + rejected + not-found share
  // one structure, scale and rhythm. Editorial participant profile, NOT an HTML table.
  function renderResult(): void {
    const r = currentResult || { nama: '', kelas: '', hasil: undefined };
    const nama = r.nama || '';
    const kelas = r.kelas || '';
    const hasil = r.hasil;
    const page = document.getElementById('resultPage') as HTMLElement;
    const lolos = hasil === 'Lolos';
    const found = hasil === 'Lolos' || hasil === 'Tidak Lolos';
    const variant: 'accepted' | 'rejected' | 'neutral' = lolos ? 'accepted' : found ? 'rejected' : 'neutral';
    const namaAman = escapeHTML(nama);
    const kelasAman = escapeHTML(kelas);

    const headerTitle = 'PENGUMUMAN RESMI HASIL SELEKSI';
    const headerBadge = lolos ? 'DITERIMA' : found ? 'BELUM DITERIMA' : 'DATA TIDAK DITEMUKAN';
    const bannerTitle = lolos
      ? 'SELAMAT! KAMU DINYATAKAN DITERIMA'
      : found
        ? 'TERIMA KASIH SUDAH MENDAFTAR'
        : 'DATA TIDAK DITEMUKAN';
    const bannerText = lolos
      ? 'Selamat bergabung bersama keluarga besar PMR Wira Skansa.'
      : found
        ? 'Untuk saat ini, kamu belum dapat bergabung sebagai anggota PMR Wira Skansa.'
        : 'Pastikan nama lengkap dan kelas sesuai data pendaftaran, lalu coba lagi.';
    const statusValue = lolos
      ? 'LULUS / DITERIMA'
      : found
        ? 'BELUM DAPAT BERGABUNG'
        : 'TIDAK DITEMUKAN';
    const statusClass = lolos ? 'is-pass' : found ? 'is-fail' : 'is-neutral';
    const school = config?.site?.school || 'SMK Negeri 1 Sukoharjo';
    const regNumber = '—';
    const noticeTitle = lolos
      ? 'INFORMASI LANJUTAN'
      : found
        ? 'PESAN PANITIA'
        : 'CEK KEMBALI DATA';
    const noticeText = lolos
      ? 'Silakan menunggu informasi lanjutan dari panitia PMR Wira Skansa sesuai pengumuman resmi.'
      : found
        ? 'Jangan berkecil hati. Terima kasih sudah menunjukkan semangat dan kepedulian untuk menjadi bagian dari PMR. Tetap semangat berkontribusi di kegiatan positif lainnya.'
        : (config?.correctionNote || 'Jika kamu merasa sudah mendaftar, hubungi panitia PMR Wira SKANSA untuk pengecekan data.');

    const actions = lolos
      ? '<button type="button" class="ann-btn ann-btn-primary" id="checkAgainBtn">&#8592; KEMBALI</button>\
            <button type="button" class="ann-btn" id="waButton">' + escapeHTML(translate('cek.actionWa')) + '</button>\
            <a class="ann-btn" href="' + link('diterima/') + '">INFO DITERIMA</a>\
            <a class="ann-btn" href="' + link('informasi/') + '">' + escapeHTML(translate('cek.actionInfo')) + '</a>'
      : found
        ? '<button type="button" class="ann-btn ann-btn-primary" id="checkAgainBtn">&#8592; KEMBALI</button>\
            <a class="ann-btn" href="' + link('informasi/') + '">' + escapeHTML(translate('cek.actionInfo')) + '</a>\
            <a class="ann-btn" href="' + link('') + '">' + escapeHTML(translate('cek.actionHome')) + '</a>'
        : '<button type="button" class="ann-btn ann-btn-primary" id="checkAgainBtn">&#8592; KEMBALI</button>\
            <a class="ann-btn" href="' + link('informasi/') + '">' + escapeHTML(translate('cek.actionReport')) + '</a>\
            <a class="ann-btn" href="' + link('') + '">' + escapeHTML(translate('cek.actionHome')) + '</a>';

    const dataItems = [
      '<div class="ann-data-item"><dt>NOMOR PENDAFTARAN</dt><dd>' + escapeHTML(regNumber) + '</dd></div>',
      '<div class="ann-data-item"><dt>NAMA PESERTA</dt><dd>' + namaAman + '</dd></div>',
      '<div class="ann-data-item"><dt>KELAS</dt><dd>' + kelasAman + '</dd></div>',
      '<div class="ann-data-item"><dt>SEKOLAH</dt><dd>' + escapeHTML(school) + '</dd></div>',
      '<div class="ann-data-item"><dt>STATUS</dt><dd>' + escapeHTML(statusValue) + '</dd></div>',
    ].join('');

    page.innerHTML = '\
    <div class="ann" data-result="' + variant + '">\
      <header class="ann-head ' + heroClass + '">\
        <div class="ann-head-inner">\
          <div class="ann-head-copy">\
            <p class="ann-kicker">' + escapeHTML(headerTitle) + '</p>\
            <h1 class="ann-title">PMR WIRA SKANSA</h1>\
          </div>\
          <div class="ann-brand" aria-hidden="true">\
            <span class="ann-brand-mark">+</span>\
            <span class="ann-brand-text">' + escapeHTML(headerBadge) + '</span>\
          </div>\
          <span class="ann-logo" aria-label="PMR Wira SKANSA">\
            <svg class="ann-logo-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">\
              <rect width="64" height="64" rx="14" fill="#ffffff" fill-opacity=".16"/>\
              <rect x="27" y="14" width="10" height="36" rx="2" fill="#ffffff"/>\
              <rect x="14" y="27" width="36" height="10" rx="2" fill="#ffffff"/>\
            </svg>\
            <span class="ann-logo-word"><strong>PMR WIRA</strong><span>SKANSA</span></span>\
          </span>\
        </div>\
      </header>\
      <div class="ann-body">\
        <div class="ann-sheet">\
          <div class="ann-identity">\
            <p class="ann-label">HASIL SELEKSI</p>\
            <h2 class="ann-name">' + escapeHTML(bannerTitle) + '</h2>\
            <p class="ann-designation">' + (lolos ? 'STATUS: DITERIMA' : found ? 'STATUS: BELUM DITERIMA' : 'STATUS: TIDAK DITEMUKAN') + '</p>\
            <p class="ann-school">' + escapeHTML(bannerText) + '</p>\
          </div>\
          <div class="ann-status-hero ' + statusClass + '">\
            <p class="ann-status-label">' + escapeHTML(translate('cek.labelStatus')) + '</p>\
            <p class="ann-status-word"><span class="ann-status-dot" aria-hidden="true"></span><span class="ann-status-accent">' + escapeHTML(statusValue) + '</span></p>\
          </div>\
          <dl class="ann-data">' + dataItems + '</dl>\
          <div class="ann-notice">\
            <h3>' + escapeHTML(noticeTitle) + '</h3>\
            <p>' + escapeHTML(noticeText) + '</p>\
          </section>\
          <p class="ann-footnote">' + escapeHTML(translate('cek.footnote')) + '</p>\
          <nav class="ann-actions" aria-label="' + escapeHTML(translate('cek.resultAria')) + '">\
            ' + actions + '\
          </nav>\
        </div>\
      </div>\
    </article>';

    const live = document.getElementById('resultLive');
    if (live) {
      live.textContent = translate('cek.liveResult', { status: statusValue }) + ' '
        + (found ? translate('cek.liveName', { name: nama, class: kelas }) : translate('cek.liveNotFound'));
    }
    bindResultActions();
  }

  function bindResultActions(): void {
    const again = document.getElementById('checkAgainBtn');
    if (again) again.addEventListener('click', () => {
      setChecking(false);
      showView('formView');
      focusTarget(document.getElementById('inputNama') as HTMLElement | null, true);
    });
    const wa = document.getElementById('waButton');
    if (wa) wa.addEventListener('click', gabungWA);
  }

  function showWaError(message: string): void {
    const el = document.getElementById('waError');
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    const wa = document.getElementById('waButton');
    if (wa) wa.setAttribute('aria-invalid', 'true');
  }

  function clearWaError(): void {
    const el = document.getElementById('waError');
    if (el) {
      el.textContent = '';
      el.hidden = true;
    }
    const wa = document.getElementById('waButton');
    if (wa) wa.removeAttribute('aria-invalid');
  }

  function gabungWA(): void {
    clearWaError();
    const raw = String((getAnnouncement().whatsappGroupUrl) || '').trim();
    if (!raw || raw === 'https://chat.whatsapp.com/') {
      showWaError(translate('cek.waMissing'));
      return;
    }
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        showWaError(translate('cek.waInvalid'));
        return;
      }
      window.open(url.href, '_blank', 'noopener,noreferrer');
    } catch {
      showWaError(translate('cek.waInvalid'));
    }
  }

  const form = document.getElementById('resultForm') as HTMLFormElement | null;
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      lihatHasil();
    });
  } else {
    document.getElementById('checkButton')?.addEventListener('click', lihatHasil);
  }

  const namaInputEl = document.getElementById('inputNama') as HTMLInputElement | null;
  const kelasInputEl = document.getElementById('inputKelas') as HTMLInputElement | null;
  namaInputEl?.addEventListener('input', () => {
    setFieldError(namaInputEl, document.getElementById('cekNameError'), null);
  });
  kelasInputEl?.addEventListener('input', () => {
    setFieldError(kelasInputEl, document.getElementById('cekClassError'), null);
  });

  document.addEventListener('pmr:languagechange', () => {
    showPublishState();
    const errorBox = document.getElementById('errorBox');
    if (lastErrorKey && errorBox?.classList.contains('show')) errorBox.textContent = translate(lastErrorKey);
    if (namaInputEl?.getAttribute('aria-invalid') === 'true') {
      setFieldError(namaInputEl, document.getElementById('cekNameError'), translate('cek.errNameRequired'));
    }
    if (kelasInputEl?.getAttribute('aria-invalid') === 'true') {
      setFieldError(kelasInputEl, document.getElementById('cekClassError'), translate('cek.errClassRequired'));
    }
    queueMicrotask(() => {
      const btn = document.getElementById('checkButton') as HTMLButtonElement | null;
      if (btn?.classList.contains('is-loading')) btn.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">search</span> ' + translate('cek.checking');
    });
    if (resultView.classList.contains('active') && currentResult) renderResult();
  });

  void loadData();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
