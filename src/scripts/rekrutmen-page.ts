import { syncReveal } from './main';

async function init() {
  try {
    const config = await window.PMR.getConfig();
    const data = config.recruitment || {};
    const esc = window.PMR.escapeHTML;
    const intro = document.getElementById('recruitIntro');
    if (data.intro && intro) intro.textContent = data.intro;
    const req = document.getElementById('requirementsList');
    if (Array.isArray(data.requirements) && req) {
      req.innerHTML = data.requirements.map((item) => '<li>' + esc(item) + '</li>').join('');
    }
    const notes = document.getElementById('notesList');
    if (Array.isArray(data.notes) && notes) {
      notes.innerHTML = data.notes.map((item) => '<li>' + esc(item) + '</li>').join('');
    }
    const stages = document.getElementById('stagesList');
    if (Array.isArray(data.stages) && stages) {
      stages.innerHTML = data.stages.map((step, i) => {
        const delay = i > 0 ? ` data-reveal-delay="${i * 80}"` : '';
        return '<div class="step-card" role="listitem" data-reveal' + delay + '>' +
          '<p class="step-num">' + String(i + 1).padStart(2, '0') + '</p>' +
          '<h3>' + esc(step.name) + '</h3>' +
          '<p>' + esc(step.desc) + '</p>' +
        '</div>';
      }).join('');
      syncReveal(stages);
    }
    const timeline = document.getElementById('timelineList');
    if (Array.isArray(data.timeline) && timeline) {
      timeline.innerHTML = data.timeline.map((row, i) => {
        const delay = i > 0 ? ` data-reveal-delay="${i * 80}"` : '';
        return '<div class="timeline-item" role="listitem" data-reveal' + delay + '>' +
          '<p class="timeline-name">' + esc(row.item) + '</p>' +
          '<p class="timeline-date">' + esc(row.date) + '</p>' +
        '</div>';
      }).join('');
      syncReveal(timeline);
    }
  } catch (e) {
    console.warn('Konten rekrutmen memakai data bawaan.', e);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { void init(); });
else void init();
