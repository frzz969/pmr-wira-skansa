import type { SiteConfig } from './main';
import {
  appendAudit,
  adminHref,
  DEFAULT_PIN,
  isValidPin,
  readSession,
  writeSession,
} from '../lib/auth';

function init(): void {
  const form = document.getElementById('loginForm') as HTMLFormElement | null;
  const input = document.getElementById('loginPin') as HTMLInputElement | null;
  const submitBtn = form?.querySelector<HTMLButtonElement>('button[type="submit"], input[type="submit"]') ?? null;
  const submitLabelEl = document.getElementById('loginSubmitLabel');
  const errorEl = document.getElementById('loginError');
  const statusEl = document.getElementById('loginStatus');
  if (!form || !input) return;

  const base = document.body.dataset.base || '/';
  const next = adminHref(base);

  // Label asli tombol; dipulihkan setelah proses selesai (sukses/gagal).
  const submitLabel = submitLabelEl?.textContent?.trim() || submitBtn?.textContent?.trim() || 'Masuk ke Panel';
  const SUBMITTING_LABEL = 'Memverifikasi PIN…';

  function status(text: string, type = ''): void {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = 'login-status' + (type ? ` is-${type}` : '');
  }

  function error(text: string): void {
    if (!errorEl) return;
    errorEl.textContent = text;
    errorEl.hidden = !text;
    input?.setAttribute('aria-invalid', text ? 'true' : 'false');
  }

  let configReady = false;
  let submitting = false;

  // Tombol submit disabled + aria-disabled selama konfigurasi belum siap atau sedang submit.
  function applySubmitState(): void {
    if (!submitBtn) return;
    const disabled = !configReady || submitting;
    submitBtn.disabled = disabled;
    submitBtn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
  }

  function setReady(ready: boolean): void {
    configReady = ready;
    input.disabled = !ready;
    applySubmitState();
  }

  // State submit: disabled + aria-disabled + teks loading + spinner; anti double submit.
  function setSubmitting(next: boolean): void {
    submitting = next;
    if (submitBtn) {
      submitBtn.classList.toggle('is-submitting', next);
      submitBtn.setAttribute('aria-busy', next ? 'true' : 'false');
    }
    if (submitLabelEl) submitLabelEl.textContent = next ? SUBMITTING_LABEL : submitLabel;
    applySubmitState();
  }

  if (readSession(localStorage)) {
    status('Sesi lokal sudah aktif. Membuka panel admin…', 'ok');
    window.location.replace(next);
    return;
  }

  let config: SiteConfig = {};
  setReady(false);
  status('Memuat konfigurasi login…', '');

  const waitForPMR = async (timeoutMs = 3000): Promise<NonNullable<typeof window.PMR> | null> => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (window.PMR?.getConfig) return window.PMR;
      await new Promise((r) => setTimeout(r, 30));
    }
    return window.PMR?.getConfig ? window.PMR : null;
  };

  const loadConfig = async (): Promise<void> => {
    try {
      const pmr = await waitForPMR();
      if (!pmr) throw new Error('PMR belum siap');
      config = await pmr.getConfig();
      configReady = true;
      setReady(true);
      status('Masukkan PIN admin lokal.', '');
      input.focus();
    } catch {
      try {
        config = window.PMR?.getDefaultConfig ? await window.PMR.getDefaultConfig() : {};
      } catch {
        config = {};
      }
      // Tetap izinkan login dengan PIN default/fallback; gate ini lokal saja.
      setReady(true);
      status('Konfigurasi gagal dimuat penuh. PIN default lokal masih bisa dipakai.', 'err');
      input.focus();
    }
  };
  void loadConfig();

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    // Cegah double submit; tombol juga disabled selama proses.
    if (submitting) return;

    error('');

    if (!configReady) {
      error('Konfigurasi belum siap. Tunggu sebentar lalu coba lagi.');
      input.focus();
      return;
    }

    setSubmitting(true);

    try {
      const typed = input.value.trim();
      if (!typed) {
        error('PIN wajib diisi.');
        input.focus();
        return;
      }
      const expected = (config.admin && config.admin.pin) || DEFAULT_PIN;
      if (!isValidPin(typed, expected)) {
        // Pesan jujur: PIN lokal salah. Tidak ada rate-limit server; tidak diklaim.
        error('PIN tidak cocok. Coba lagi.');
        input.select();
        return;
      }
      try {
        writeSession();
        appendAudit('login-ui', 'sesi UI lokal dibuka');
      } catch {
        // session/audit gagal tidak boleh memalsukan login sukses
        error('Gagal menyimpan sesi lokal di browser ini.');
        input.focus();
        return;
      }
      status('PIN cocok. Membuka panel admin…', 'ok');
      window.location.replace(next);
    } finally {
      // Selalu re-enable tombol setelah hasil, kecuali navigasi sukses menggantikan halaman.
      setSubmitting(false);
    }
  });

  input.addEventListener('input', () => error(''));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
