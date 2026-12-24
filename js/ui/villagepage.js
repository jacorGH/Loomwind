// VILLAGE PAGE — everything Lanternroot can grow into, and what it takes.
import { ICON } from './icons.js';
import { purse, price, share } from './purse.js';
import { BUILDINGS } from '../game/village.js';
import { $ } from '../core/util.js';

/* first = the building to show at the top (you are standing at its plot) */
export function openVillage(ui, first) {
  const G = ui.G,
    s = G.save,
    V = G.village;
  const ids = Object.keys(BUILDINGS).filter(id => V.shows(id));
  // what you can do now first, then what is not finished, then the rest
  const rank = id => {
    const n = V.next(id);
    return (id === first ? -10 : 0) + (!n ? 5 : G.loot.has(n.cost) ? 0 : 2 - share(n.cost, s));
  };
  ids.sort((a, b) => rank(a) - rank(b));
  const row = id => {
    const B = BUILDINGS[id],
      n = V.level(id),
      next = V.next(id),
      free = next && !Object.keys(next.cost).length,
      can = next && G.loot.has(next.cost);
    const dots = B.levels.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    return `<div class="house ${n ? 'up' : ''}">
      <span class="ico">${ICON[B.icon]}</span>
      <div class="txt">
        <h4>${B.name}<span class="dots">${dots}</span></h4>
        <p>${next ? next.text : B.levels[n - 1].text}</p>
        ${
          next
            ? `<button class="btn small ${can ? '' : 'ghost'}" data-b="${id}" ${can ? '' : 'disabled'}>${
                free ? 'Open it' : `${n ? 'Improve' : 'Build'} ${price(next.cost, s)}`
              }</button>`
            : '<p class="note">Finished.</p>'
        }
      </div>
    </div>`;
  };
  const page = ui.sheet(
    'The village',
    `<div class="strip"></div>
    <p class="note center">Calm wild kin and pick colored cotton to find fibers.</p>
    ${ids.map(row).join('')}`,
  );
  page.classList.add('village');
  $(page, '.strip').append(purse(s, true));
  page.addEventListener('click', e => {
    const id = e.target.closest('[data-b]')?.dataset.b;
    if (!id) return;
    ui.snd('tap');
    ui.closeAll();
    ui.app.onScreensClosed();
    V.raise(id);
  });
  ui.open(page);
}
