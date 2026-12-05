import type { SiteConfig } from './main';
import { isPublished as isPublishedNow, lookupParticipant, normalizeCountdown } from '../lib/participants';

type Result = { nama: string; kelas: string; hasil?: string };

/* Local SVG marks. Decorative parents stay aria-hidden; the status word carries meaning. */
const SEAL_ACCEPTED = '<svg class="mark-svg" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
  '<circle class="seal-ring" cx="20" cy="20" r="15" stroke="currentColor" stroke-width="1" opacity="0.45"/>' +
  '<path class="seal-check" d="M12.5 20.5 17.6 25.4 27.5 14.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path class="seal-etch" d="M20 3.6v3.1M20 33.3v3.1M3.6 20h3.1M33.3 20h3.1" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.5"/>' +
  '</svg>';

const MARK_REJECTED = '<svg class="mark-svg" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
  '<path class="mark-heart" d="M20 30.5c-1.2-.9-8.6-5.8-10.6-11C7.9 15.9 10 11.5 14.2 11.5c2.7 0 4.6 1.6 5.8 3.4 1.2-1.8 3.1-3.4 5.8-3.4 4.2 0 6.3 4.4 4.8 8-2 5.2-9.4 10.1-10.6 11Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>' +
  '<path class="mark-pause" d="M17.6 16.2v7.6M22.4 16.2v7.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
  '</svg>';

const MARK_NEUTRAL = '<svg class="mark-svg" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
  '<circle class="mark-loop" cx="20" cy="20" r="13.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="62 23" transform="rotate(-90 20 20)"/>' +
  '<path class="mark-dot" d="M20 18.4v3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
  '</svg>';

const DRAW_EMPTY = '<svg class="draw-svg" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
  '<path class="draw-frame" d="M9 11.5h22v17H9z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>' +
  '<path class="draw-line-a" d="M13.5 18h9" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>' +
  '<path class="draw-line-b" d="M13.5 22.5h5.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>' +
  '<circle class="draw-dot" cx="25.8" cy="23.2" r="2.1" stroke="currentColor" stroke-width="1.3"/>' +
  '</svg>';

function init(): void {
  const formView = document.getElementById('formView');
  const countdownView = document.getElementById('countdownView');
  const resultView = document.getElementById('resultView');
  if (!formView || !countdownView || !resultView) return;

  let config: SiteConfig | null = null;
  let currentResult: Result | null = null;
  let countdownTimer: number | null = null;
  const base = window.PMR?.base || document.body.dataset.base || '/';
  const link = (p: string) => `${base}${p}`;

  function scrollPageTop(): void {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function focusTarget(el: HTMLElement | null): void {
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  function showView(id: string): void {
    [formView, countdownView, resultView].forEach((v) => v.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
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
    return d.toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
  }

  function showPublishState(): void {
    const box = document.getElementById('publishState');
    if (!box) return;
    const a = getAnnouncement();
    if (a.status === 'closed') {
      box.className = 'notice notice-warn';
      box.innerHTML = '<strong>Pengumuman belum dibuka.</strong><p>' + escapeHTML(a.closedMessage || 'Hasil seleksi belum dipublikasikan. Pantau informasi dari pengurus PMR Wira.') + '</p>';
      box.hidden = false;
      return;
    }
    if (a.publishAt && !isPublished()) {
      box.className = 'notice notice-info';
      box.innerHTML = '<strong>Hasil belum dipublikasikan.</strong><p>Pengumuman dijadwalkan pada <strong>' + escapeHTML(formatDateTime(a.publishAt)) + '</strong>.</p>';
      box.hidden = false;
      return;
    }
    box.hidden = true;
    box.innerHTML = '';
  }

  async function loadData(): Promise<void> {
    try {
      config = await window.PMR.getConfig();
      showPublishState();
    } catch (err) {
      const box = document.getElementById('errorBox');
      if (box) {
        box.textContent = 'Data tidak bisa dimuat. Pastikan halaman dibuka lewat server/GitHub Pages.';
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
    if (!errorBox) return;

    if (!nama || !kelas) {
      errorBox.textContent = 'Nama dan kelas harus diisi terlebih dahulu.';
      errorBox.classList.add('show');
      focusTarget((!nama ? namaInput : kelasInput) as HTMLElement | null);
      return;
    }
    if (!isPublished()) {
      errorBox.textContent = 'Hasil seleksi belum dipublikasikan. Coba lagi sesuai jadwal pengumuman.';
      errorBox.classList.add('show');
      showPublishState();
      focusTarget(errorBox);
      return;
    }
    errorBox.classList.remove('show');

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
      renderResult();
      showView('resultView');
      focusTarget(document.getElementById('resultPage') as HTMLElement | null);
      return;
    }
    showView('countdownView');
    const live = document.getElementById('resultLive');
    if (live) live.textContent = 'Hasil seleksi sedang disiapkan.';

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
        box.style.animation = 'none';
        void box.offsetWidth;
        box.style.animation = 'countPop 700ms cubic-bezier(0.23, 1, 0.32, 1)';
      } else {
        if (countdownTimer !== null) clearInterval(countdownTimer);
        countdownTimer = null;
        renderResult();
        showView('resultView');
        focusTarget(document.getElementById('resultPage') as HTMLElement | null);
      }
    }, 1000);
  }

  function renderResult(): void {
    const r = currentResult || { nama: '', kelas: '', hasil: undefined };
    const nama = r.nama || '';
    const kelas = r.kelas || '';
    const hasil = r.hasil;
    const page = document.getElementById('resultPage') as HTMLElement;
    const lolos = hasil === 'Lolos';
    const found = hasil === 'Lolos' || hasil === 'Tidak Lolos';
    const variant: 'accepted' | 'rejected' | 'neutral' = lolos ? 'accepted' : found ? 'rejected' : 'neutral';
    const heroClass = lolos ? 'pass' : found ? 'fail' : 'neutral';
    const namaAman = escapeHTML(nama);
    const kelasAman = escapeHTML(kelas);

    const statusWord = lolos ? 'Lolos seleksi' : found ? 'Belum lolos' : 'Data tidak ditemukan';
    const headline = lolos
      ? 'Selamat, ' + namaAman + '.'
      : found
        ? 'Terima kasih sudah mencoba, ' + namaAman + '.'
        : 'Nama ini belum terdaftar.';
    const lead = lolos
      ? 'Kamu tercatat sebagai peserta yang lolos seleksi anggota PMR Wira SMK Negeri 1 Sukoharjo.'
      : found
        ? 'Kali ini kamu belum terpilih dalam seleksi anggota PMR Wira. Usaha dan keberanianmu untuk mencoba tetap berarti.'
        : 'Periksa kembali nama lengkap dan kelas. Penulisan harus sama dengan data saat pendaftaran.';
    const nextLabel = found ? 'Langkah selanjutnya' : 'Yang bisa dilakukan';
    const nextTitle = lolos ? 'Satu langkah lagi.' : found ? 'Tetap melangkah.' : 'Coba periksa lagi datamu.';
    const nextText = lolos
      ? 'Selamat bergabung. Pantau informasi dari pengurus PMR Wira untuk jadwal pertemuan dan kegiatan selanjutnya. Lihat juga informasi peserta lolos.'
      : found
        ? 'Terima kasih sudah mengikuti proses seleksi. Tetap semangat belajar, jaga kepedulian, dan terus ikut kegiatan positif di sekolah.'
        : 'Pastikan ejaan nama lengkap, spasi, dan penulisan kelas sama seperti saat mendaftar. Jika masih belum ditemukan, hubungi pengurus PMR Wira melalui halaman Informasi.';
    const quote = lolos
      ? 'Sampai jumpa di kegiatan PMR Wira.'
      : found
        ? 'Hasil hari ini bukan akhir dari proses belajarmu.'
        : 'Cek kembali datamu dengan tenang, lalu coba lagi.';
    const quoteClass = lolos ? 'quote-pass' : found ? 'quote-fail' : 'quote-neutral';
    const mark = lolos ? SEAL_ACCEPTED : found ? MARK_REJECTED : DRAW_EMPTY;
    const nameLabel = found ? 'Nama' : 'Nama yang dicari';
    const classLabel = found ? 'Kelas' : 'Kelas yang dicari';
    const actions = lolos
      ? '<button type="button" class="btn wa" id="waButton">Gabung grup WhatsApp</button>\
            <a class="btn primary-action" href="' + link('diterima/') + '">Info peserta lolos</a>\
            <button type="button" class="btn again" id="checkAgainBtn">Cek nama lain</button>\
            <a class="btn home-link" href="' + link('') + '">Ke beranda</a>'
      : found
        ? '<button type="button" class="btn primary-action" id="checkAgainBtn">Cek nama lain</button>\
            <a class="btn home-link" href="' + link('') + '">Ke beranda</a>'
        : '<button type="button" class="btn primary-action" id="checkAgainBtn">Periksa lagi</button>\
            <a class="btn again" href="' + link('informasi/') + '">Lapor koreksi data</a>\
            <a class="btn home-link" href="' + link('') + '">Kembali ke beranda</a>';

    page.innerHTML = '\
    <div class="result-container" data-result="' + variant + '">\
      <div class="result-hero ' + heroClass + '" data-result="' + variant + '">\
        <span class="result-sheen" aria-hidden="true"></span>\
        <span class="result-tone" aria-hidden="true"></span>\
        <svg class="result-dimension" viewBox="0 0 320 320" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">\
          <circle cx="160" cy="160" r="118" stroke="currentColor" stroke-width="1" opacity="0.28"/>\
          <circle cx="160" cy="160" r="86" stroke="currentColor" stroke-width="1" opacity="0.18"/>\
          <path d="M160 30v260M30 160h260" stroke="currentColor" stroke-width="1" opacity="0.12"/>\
        </svg>\
        <div class="result-inner">\
          <div class="result-top">\
            <p class="result-kicker result-reveal">PMR Wira · SMK Negeri 1 Sukoharjo</p>\
            <div class="result-status result-reveal" role="status" aria-label="Status seleksi: ' + escapeHTML(statusWord) + '">\
              <span class="status-mark ' + heroClass + '" role="img" aria-label="Tanda status: ' + escapeHTML(statusWord) + '">' + mark + '</span>\
              <span class="status-word">' + statusWord + '</span>\
            </div>\
            <h2 class="result-reveal">' + headline + '</h2>\
            <p class="result-lead result-reveal">' + lead + '</p>\
          </div>\
          <div class="identity result-reveal" aria-label="Identitas peserta">\
            <div class="identity-item"><span class="label">' + nameLabel + '</span><span class="value">' + namaAman + '</span></div>\
            <div class="identity-item"><span class="label">' + classLabel + '</span><span class="value">' + kelasAman + '</span></div>\
            <div class="identity-item"><span class="label">Sekolah</span><span class="value">SMK Negeri 1 Sukoharjo</span></div>\
          </div>\
        </div>\
      </div>\
      <div class="result-body">\
        <div class="result-details">\
          <div class="result-next result-reveal">\
            <p class="result-next-label">' + nextLabel + '</p>\
            <h4>' + nextTitle + '</h4>\
            <p class="note-text">' + nextText + '</p>\
          </div>\
          <p class="result-quote ' + quoteClass + ' result-reveal">' + quote + '</p>\
          <div class="actions result-reveal">\
            ' + actions + '\
          </div>\
        </div>\
      </div>\
    </div>';

    const live = document.getElementById('resultLive');
    if (live) live.textContent = 'Hasil seleksi: ' + statusWord + '. ' + (found ? ('Nama ' + nama + ', kelas ' + kelas + '.') : 'Data tidak ditemukan.');
    bindResultActions();
  }

  function bindResultActions(): void {
    const again = document.getElementById('checkAgainBtn');
    if (again) again.addEventListener('click', () => {
      showView('formView');
      focusTarget(document.getElementById('inputNama') as HTMLElement | null);
    });
    const wa = document.getElementById('waButton');
    if (wa) wa.addEventListener('click', gabungWA);
  }

  function gabungWA(): void {
    const raw = String((getAnnouncement().whatsappGroupUrl) || '').trim();
    if (!raw || raw === 'https://chat.whatsapp.com/') {
      alert('Link grup WhatsApp belum ditambahkan.');
      return;
    }
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        alert('Link grup WhatsApp tidak valid.');
        return;
      }
      window.open(url.href, '_blank', 'noopener,noreferrer');
    } catch {
      alert('Link grup WhatsApp tidak valid.');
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

  void loadData();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
