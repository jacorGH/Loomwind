// WEAVE CHART — every body against every spirit: 64 squares, and each fills in once you have woven
// that pair. Filling the chart earns tufts and moonthread, see game/chart.js.
import { ICON, icon } from './icons.js';
import { some } from './purse.js';
import { SPECIES } from '../kin/species.js';
import { speciesGene, mergeGenes, makeKin, elementOf } from '../kin/genome.js';
import { ELEMENTS, cssColor } from '../kin/elements.js';
import { CHART_GIFTS, pairKey } from '../game/chart.js';
import { $, $$ } from '../core/util.js';

export function openChart(ui) {
  const G = ui.G,
    s = G.save,
    ids = Object.keys(SPECIES),
    n = Object.keys(s.chart).length;
  const head = id =>
    `<span class="who"><img alt="${SPECIES[id].name}" src="${ui.P.get(speciesGene(id), 2, !s.met[id + '!'])}"></span>`;
  const next = CHART_GIFTS.find(g => n < g.at);
  const page = ui.sheet(
    'Weave chart',
    `<p>The body comes from the left, the spirit from above. Every pair makes somebody new.</p>
    <p class="bestline">${icon('chart')} <b>${n}</b> of 64 woven${next ? `. At ${next.at}: ${next.tufts ? some('tufts', next.tufts) : ''} ${next.moon ? some('moon', next.moon) : ''}` : ''}</p>
    <div class="chartgrid">
      <span class="corner">${ICON.loom}</span>${ids.map(head).join('')}
      ${ids
        .map(
          a =>
            head(a) +
            ids
              .map(b => {
                const known = s.chart[pairKey(a, b)];
                return `<button class="cell ${known ? 'known' : ''}" data-a="${a}" data-b="${b}" aria-label="${SPECIES[a].name} with ${SPECIES[b].name}"></button>`;
              })
              .join(''),
        )
        .join('')}
    </div>
    <p class="which"></p>`,
  );
  page.classList.add('charted');
  const child = (a, b) => makeKin(mergeGenes(speciesGene(a), speciesGene(b), 7), 5);
  // portraits take a moment each, so they appear one after the other
  const todo = $$(page, '.cell.known');
  const paint = () => {
    const c = todo.shift();
    if (!c || !page.isConnected) return;
    const k = child(c.dataset.a, c.dataset.b);
    c.innerHTML = `<img alt="" src="${ui.P.of(k)}">`;
    c.style.setProperty('--c', cssColor(ELEMENTS[elementOf(k)].color));
    ui.hold(c, k);
    setTimeout(paint, 16);
  };
  page.addEventListener('click', e => {
    const c = e.target.closest('.cell');
    if (!c) return;
    ui.snd('tap');
    const { a, b } = c.dataset,
      known = s.chart[pairKey(a, b)];
    $(page, '.which').textContent = known
      ? `${SPECIES[a].name} with ${SPECIES[b].name} makes ${child(a, b).name}. Press and hold for a closer look.`
      : `${SPECIES[a].name} with ${SPECIES[b].name}: not woven yet.`;
    $$(page, '.cell').forEach(q => q.classList.toggle('on', q === c));
  });
  ui.open(page, { enter: paint });
}
