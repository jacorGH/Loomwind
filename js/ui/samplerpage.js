// SAMPLER PAGE — the quilt of everything you have done, and what is still missing.
import { ICON, icon } from './icons.js';
import { PATCHES, TUFTS } from '../game/sampler.js';
import { $, $$, el } from '../core/util.js';

export function openSampler(ui) {
  const S = ui.G.sampler;
  let at = PATCHES.find(p => !S.has(p.id)) || PATCHES[0];
  const page = el(
    'div',
    'screen sheet sampler',
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2>Sampler</h2><span class="own">${S.count}/${PATCHES.length}</span>
    </header>
    <div class="weft scroll"><div class="quilt">
      ${PATCHES.map(
        (p, i) =>
          `<button class="sq s${i % 5} ${S.has(p.id) ? 'done' : ''}" data-p="${p.id}" aria-label="${p.name}">${ICON[p.icon]}</button>`,
      ).join('')}
    </div></div>
    <div class="panel cloth"><div class="about"></div></div>`,
  );
  const draw = () => {
    $$(page, '[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === at.id));
    const day = S.s.done[at.id],
      n = S.s.n[at.id] || 0;
    $(page, '.about').innerHTML = `<h3>${icon(at.icon)} ${at.name}</h3><p>${at.text}</p>
      <p class="note">${
        day
          ? `Sewn on ${new Date(day + 'T12:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}.`
          : at.n > 1
            ? `${n} of ${at.n} so far. Worth ${TUFTS} tufts.`
            : `Not yet. Worth ${TUFTS} tufts.`
      }</p>`;
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    const id = e.target.closest('[data-p]')?.dataset.p;
    if (!id) return;
    at = PATCHES.find(p => p.id === id);
    ui.snd('tap');
    draw();
  };
  ui.open(page, { enter: draw });
}
