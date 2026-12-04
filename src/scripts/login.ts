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
  const errorEl = document.getElementById('loginError');
  const statusEl = document.getElementById('loginStatus');
  if (!form || !input) return;

  const base = document.body.dataset.base || '/';
  const next = adminHref(base);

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

  function setReady(ready: boolean): void {
    if (submitBtn) submitBtn.disabled = !ready;
    input.disabled = !ready;
  }

  if (readSession(localStorage)) {
    status('Sesi lokal sudah aktif. Membuka panel admin…', 'ok');
    window.location.replace(next);
    return;
  }

  let config: SiteConfig = {};
  let configReady = false;
  setReady(false);
  status('Memuat konfigurasi login…', '');

  const loadConfig = async (): Promise<void> => {
    try {
      if (!window.PMR?.getConfig) throw new Error('PMR belum siap');
      config = await window.PMR.getConfig();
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
      configReady = true;
      setReady(true);
      status('Konfigurasi gagal dimuat penuh. PIN default lokal masih bisa dipakai.', 'err');
      input.focus();
    }
  };
  void loadConfig();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    error('');
    if (!configReady) {
      error('Konfigurasi belum siap. Tunggu sebentar lalu coba lagi.');
      return;
    }
    const typed = input.value.trim();
    if (!typed) {
      error('PIN wajib diisi.');
      input.focus();
      return;
    }
    const expected = (config.admin && config.admin.pin) || DEFAULT_PIN;
    if (!isValidPin(typed, expected)) {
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
      return;
    }
    status('PIN cocok. Membuka panel admin…', 'ok');
    window.location.replace(next);
  });

  input.addEventListener('input', () => error(''));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
