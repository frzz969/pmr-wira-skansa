import './main';
import { translate } from './i18n';

async function init() {
  try {
    const config = await window.PMR.getConfig();
    const esc = window.PMR.escapeHTML;
    const s = config.schedule || {};
    const lead = document.getElementById('welcomeLead');
    if (s.welcomeLead && lead) lead.textContent = s.welcomeLead;
    const o = s.orientation || {};
    const setText = (id: string, val?: string) => { const el = document.getElementById(id); if (val && el) el.textContent = val; };
    setText('orientationTitle', o.title);
    setText('orientDate', o.date);
    setText('orientTime', o.time);
    setText('orientLocation', o.location);
    setText('orientNote', o.note);
    const pic = s.pic || {};
    setText('picName', pic.name);
    setText('picContact', pic.contact);
    function renderList(id: string, arr?: string[]) {
      if (!Array.isArray(arr) || !arr.length) return;
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = arr.map((item) => '<li>' + esc(item) + '</li>').join('');
    }
    renderList('dressList', s.dressCode);
    renderList('itemsList', s.itemsToBring);
    renderList('notesList', s.notes);
  } catch (e) {
    console.warn('Konten peserta lolos memakai data bawaan.', e);
  }
  addChecklistNote();
}

function addChecklistNote(): void {
  if (document.getElementById('checklistNote')) return;
  const target = document.getElementById('uxChecklist') || document.getElementById('itemsList');
  if (!target) return;
  const p = document.createElement('p');
  p.id = 'checklistNote';
  p.className = 'note-text';
  p.textContent = translate('acc.checklistNote');
  target.parentElement?.appendChild(p);
  document.addEventListener('pmr:languagechange', () => {
    p.textContent = translate('acc.checklistNote');
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { void init(); });
else void init();
