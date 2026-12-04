import type { SiteConfig } from './main';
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
    const namaAman = escapeHTML(nama);
    const kelasAman = escapeHTML(kelas);

    if (!found) {
      page.innerHTML = '\
      <div class="result-container">\
        <div class="result-hero neutral">\
          <div class="result-inner">\
            <div class="result-top">\
              <p class="result-kicker result-reveal">PMR Wira · SMK Negeri 1 Sukoharjo</p>\
              <div class="result-status result-reveal">\
                <span class="status-mark neutral" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg></span>\
                <span class="status-word">Data tidak ditemukan</span>\
              </div>\
              <h2 class="result-reveal">Nama ini belum terdaftar.</h2>\
              <p class="result-lead result-reveal">Periksa kembali nama lengkap dan kelas. Penulisan harus sama dengan data saat pendaftaran.</p>\
            </div>\
            <div class="identity result-reveal">\
              <div class="identity-item"><span class="label">Nama yang dicari</span><span class="value">' + namaAman + '</span></div>\
              <div class="identity-item"><span class="label">Kelas yang dicari</span><span class="value">' + kelasAman + '</span></div>\
              <div class="identity-item"><span class="label">Sekolah</span><span class="value">SMK Negeri 1 Sukoharjo</span></div>\
            </div>\
          </div>\
        </div>\
        <div class="result-body">\
          <div class="result-details">\
            <div class="result-next result-reveal">\
              <p class="result-next-label">Yang bisa dilakukan</p>\
              <h4>Coba periksa lagi datamu.</h4>\
              <p class="note-text">Pastikan ejaan nama lengkap, spasi, dan penulisan kelas sama seperti saat mendaftar. Jika masih belum ditemukan, hubungi pengurus PMR Wira melalui halaman Informasi.</p>\
            </div>\
            <div class="actions result-reveal">\
              <button type="button" class="btn primary-action" id="checkAgainBtn">Periksa lagi</button>\
              <a class="btn again" href="' + link('informasi/') + '">Lapor koreksi data</a>\
              <a class="btn home-link" href="' + link('') + '">Kembali ke beranda</a>\
            </div>\
          </div>\
        </div>\
      </div>';
      bindResultActions();
      return;
    }

    const statusWord = lolos ? 'Lolos seleksi' : 'Belum lolos';
    const headline = lolos ? 'Selamat, ' + namaAman + '.' : 'Terima kasih sudah mencoba, ' + namaAman + '.';
    const lead = lolos
      ? 'Kamu tercatat sebagai peserta yang lolos seleksi anggota PMR Wira SMK Negeri 1 Sukoharjo.'
      : 'Kali ini kamu belum terpilih dalam seleksi anggota PMR Wira. Usaha dan keberanianmu untuk mencoba tetap berarti.';
    const nextTitle = lolos ? 'Satu langkah lagi.' : 'Tetap melangkah.';
    const nextText = lolos
      ? 'Selamat bergabung. Pantau informasi dari pengurus PMR Wira untuk jadwal pertemuan dan kegiatan selanjutnya. Lihat juga informasi peserta lolos.'
      : 'Terima kasih sudah mengikuti proses seleksi. Tetap semangat belajar, jaga kepedulian, dan terus ikut kegiatan positif di sekolah.';
    const quote = lolos ? 'Sampai jumpa di kegiatan PMR Wira.' : 'Hasil hari ini bukan akhir dari proses belajarmu.';
    const mark = lolos
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 8l8 8M16 8l-8 8"/></svg>';

    page.innerHTML = '\
    <div class="result-container">\
      <div class="result-hero ' + (lolos ? 'pass' : 'fail') + '">\
        <div class="result-inner">\
          <div class="result-top">\
            <p class="result-kicker result-reveal">PMR Wira · SMK Negeri 1 Sukoharjo</p>\
            <div class="result-status result-reveal">\
              <span class="status-mark ' + (lolos ? 'pass' : 'fail') + '" aria-hidden="true">' + mark + '</span>\
              <span class="status-word">' + statusWord + '</span>\
            </div>\
            <h2 class="result-reveal">' + headline + '</h2>\
            <p class="result-lead result-reveal">' + lead + '</p>\
          </div>\
          <div class="identity result-reveal" aria-label="Identitas peserta">\
            <div class="identity-item"><span class="label">Nama</span><span class="value">' + namaAman + '</span></div>\
            <div class="identity-item"><span class="label">Kelas</span><span class="value">' + kelasAman + '</span></div>\
            <div class="identity-item"><span class="label">Sekolah</span><span class="value">SMK Negeri 1 Sukoharjo</span></div>\
          </div>\
        </div>\
      </div>\
      <div class="result-body">\
        <div class="result-details">\
          <div class="result-next result-reveal">\
            <p class="result-next-label">Langkah selanjutnya</p>\
            <h4>' + nextTitle + '</h4>\
            <p class="note-text">' + nextText + '</p>\
          </div>\
          <p class="result-quote ' + (lolos ? 'quote-pass' : 'quote-fail') + ' result-reveal">' + quote + '</p>\
          <div class="actions result-reveal">\
            ' + (lolos ? '<button type="button" class="btn wa" id="waButton">Gabung grup WhatsApp</button>' : '') + '\
            ' + (lolos ? '<a class="btn primary-action" href="' + link('diterima/') + '">Info peserta lolos</a>' : '') + '\
            <button type="button" class="btn ' + (lolos ? 'again' : 'primary-action') + '" id="checkAgainBtn">Cek nama lain</button>\
            <a class="btn home-link" href="' + link('') + '">Ke beranda</a>\
          </div>\
        </div>\
      </div>\
    </div>';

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
