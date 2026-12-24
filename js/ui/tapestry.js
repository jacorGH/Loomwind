// TAPESTRY — the cloth you stitch your talents into. Giants mode has a war banner instead, which is
// the same page with other stitches. The stitches themselves are in game/talents.js.
import { ICON, icon } from './icons.js';
import { purse, price } from './purse.js';
import { TALENTS, BRANCHES, BANNER, BANNER_BRANCHES } from '../game/talents.js';
import { $, $$, el } from '../core/util.js';

/* what the next rank of a stitch costs, or null when it is done */
export function nextCost(t, rank) {
  const c = (t.moon || t.cost)[rank];
  if (c === undefined) return null;
  return t.moon ? { moon: c } : { tufts: c };
}
const most = t => (t.moon || t.cost).length;
const listOf = G => (G.army ? BANNER : TALENTS);
/* the stitch right above this one */
const above = (G, t) => {
  const col = listOf(G).filter(q => q.in === t.in);
  return col[col.indexOf(t) - 1];
};
const open = (G, t) => {
  const up = above(G, t);
  return !up || !!G.save.talents[up.id];
};
/* how many stitches you could sew right now, for the menu */
export function affordable(G) {
  return listOf(G).filter(t => {
    const c = nextCost(t, G.save.talents[t.id] || 0);
    return c && open(G, t) && G.loot.has(c);
  }).length;
}
/* the cheapest stitch you can work towards */
export function nextStitch(G) {
  return listOf(G)
    .map(t => ({ t, cost: nextCost(t, G.save.talents[t.id] || 0) }))
    .filter(q => q.cost?.tufts && open(G, q.t))
    .sort((a, b) => a.cost.tufts - b.cost.tufts)[0];
}

export function openTapestry(ui) {
  const G = ui.G,
    s = G.save,
    list = listOf(G),
    branches = G.army ? BANNER_BRANCHES : BRANCHES;
  const rank = t => s.talents[t.id] || 0;
  let at = null;

  const column = id => {
    const B = branches[id];
    return `<div class="col" style="--c:${B.color}">
      <h4>${B.name}</h4>
      ${list
        .filter(t => t.in === id)
        .map(
          t => `<button class="stitch ${t.moon ? 'lunar' : ''}" data-t="${t.id}" aria-label="${t.name}">
            <i class="cord"></i><span class="disc">${ICON[t.icon]}</span>
            <span class="dots">${'<i></i>'.repeat(most(t))}</span>
          </button>`,
        )
        .join('')}
    </div>`;
  };
  const page = el(
    'div',
    'screen sheet tapestry',
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2>${G.army ? 'War banner' : 'Tapestry'}</h2><span class="own"></span>
    </header>
    <div class="weft scroll"><div class="cloth cols n${Object.keys(branches).length}">
      ${Object.keys(branches).map(column).join('')}
    </div></div>
    <div class="panel cloth">
      <div class="about scroll"></div>
      <div class="btns">
        <button class="btn" data-sew></button>
        <button class="btn ghost" data-undo aria-label="Unpick everything">${icon('scissors')}</button>
      </div>
    </div>`,
  );
  const own = purse(s);
  $(page, '.own').replaceWith(own);

  const draw = () => {
    own.fill();
    for (const b of $$(page, '[data-t]')) {
      const t = list.find(q => q.id === b.dataset.t),
        n = rank(t),
        cost = nextCost(t, n),
        free = open(G, t);
      b.classList.toggle('some', n > 0);
      b.classList.toggle('full', !cost);
      b.classList.toggle('shut', !free);
      b.classList.toggle('can', !!cost && free && G.loot.has(cost));
      b.classList.toggle('on', t === at);
      $$(b, '.dots i').forEach((d, i) => d.classList.toggle('on', i < n));
    }
    const n = rank(at),
      cost = nextCost(at, n),
      free = open(G, at),
      sew = $(page, '[data-sew]');
    $(page, '.about').innerHTML =
      `<h3 style="--c:${branches[at.in].color}">${icon(at.icon)} ${at.name}</h3>
      <p>${at.text}</p>
      <p class="note">${
        !free
          ? `Sew ${above(G, at).name} first.`
          : cost
            ? `${n} of ${most(at)} sewn.`
            : most(at) > 1
              ? 'All sewn.'
              : 'Sewn.'
      }</p>`;
    sew.innerHTML = cost ? `Sew ${price(cost, s)}` : 'Done';
    sew.disabled = !cost || !free || !G.loot.has(cost);
    $(page, '[data-undo]').disabled = !Object.keys(s.talents).length;
  };
  const sew = () => {
    const cost = nextCost(at, rank(at));
    if (!cost || !open(G, at) || !G.loot.pay(cost)) return;
    s.talents[at.id] = rank(at) + 1;
    G.perks.refresh();
    G.tell('stitch', at.id);
    G.store();
    ui.snd('stitch');
    G.haptic([8, 40, 8, 40, 20]);
    draw();
    const b = $(page, `[data-t="${at.id}"] .disc`);
    b.animate(
      [
        { transform: 'scale(0.7) rotate(-20deg)', filter: 'brightness(2.4)' },
        { transform: 'scale(1.3) rotate(6deg)', filter: 'brightness(1.6)', offset: 0.45 },
        { transform: 'none', filter: 'none' },
      ],
      { duration: 520, easing: 'ease-out' },
    );
  };
  const undo = async () => {
    const back = { tufts: 0, moon: 0 };
    for (const t of list)
      for (let i = 0; i < rank(t); i++)
        for (const [k, n] of Object.entries(nextCost(t, i))) back[k] += n;
    const sure = await ui.ask(
      'Unpick everything?',
      `You get everything back: ${back.tufts} tufts${back.moon ? ` and ${back.moon} moonthread` : ''}. Then you can sew something else.`,
      'Unpick',
      'Keep it',
    );
    if (!sure) return;
    s.talents = {};
    s.tufts += back.tufts;
    s.moon += back.moon;
    G.perks.refresh();
    G.store();
    ui.snd('untie');
    draw();
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t) {
      const same = at.id === t;
      at = list.find(q => q.id === t);
      if (!same) ui.snd('tap');
      draw();
    }
    if (e.target.closest('[data-sew]')) sew();
    if (e.target.closest('[data-undo]')) undo();
  };
  // start with something you can afford
  at = nextStitch(G)?.t || list[0];
  ui.open(page, { enter: draw });
}
