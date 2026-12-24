// WHAT NOW — your goal, three wishes, and a few things that are worth doing next. This page is the
// answer to "I have ten minutes, what should I do?"
import { ICON, icon } from './icons.js';
import { some } from './purse.js';
import { openMap } from './map.js';
import { openTapestry, affordable, nextStitch } from './tapestry.js';
import { ideas } from './ideas.js';
import { $, $$, clamp } from '../core/util.js';

const SWAP = 5; // tufts it costs to wish for something else

export function openTodo(ui) {
  const G = ui.G,
    s = G.save,
    W = G.wishes;
  W.fill();
  const page = ui.sheet(
    'What now',
    `<button class="cloth goalcard" data-map>${icon('needle')}<span><small>Your goal</small>${G.goalText()}</span></button>
    <div class="wishpart"></div>
    <h3>Worth doing</h3>
    <div class="ideas"></div>`,
  );
  const wishRow = (w, i) => `<div class="wishrow">
      <span class="ico">${ICON[W.icon(w)] || ICON.wish}</span>
      <span class="txt"><b>${W.text(w)}</b>
        <span class="spindle xp"><i style="transform:scaleX(${clamp(w.have / w.n)})"></i></span></span>
      <span class="end">${some('tufts', '+' + w.pay)}<small>${w.have}/${w.n}</small></span>
      <button class="swap" data-swap="${i}" aria-label="Wish for something else">${ICON.swap}</button>
    </div>`;
  const draw = () => {
    const [n, of] = W.toGift;
    $(page, '.wishpart').innerHTML = !W.open
      ? ''
      : `<h3>Wishes</h3>
      ${W.list.map(wishRow).join('')}
      <p class="knots5">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(of - n)}
        <span>${of - n === 1 ? 'One more wish' : `${of - n} more wishes`} until the village leaves you a bundle</span></p>`;
    const L = [];
    const can = affordable(G),
      next = nextStitch(G);
    const cloth = G.army ? 'War banner' : 'Tapestry';
    if (can)
      L.push({
        icon: 'tapestry',
        text: can === 1 ? 'You can afford a stitch' : `You can afford ${can} stitches`,
        note: `Open the ${cloth}`,
        hot: true,
        run: () => openTapestry(ui),
      });
    else if (next && (s.stats.tufts || 0) > 0)
      L.push({
        icon: next.t.icon,
        text: `${next.cost.tufts - s.tufts} more tufts for ${next.t.name}`,
        note: next.t.text,
        run: () => openTapestry(ui),
      });
    L.push(...ideas(ui));
    $(page, '.ideas').innerHTML =
      L.slice(0, 7)
        .map(
          (
            q,
            i,
          ) => `<button class="idea ${q.hot ? 'hot' : ''}" data-i="${i}" ${q.run ? '' : 'disabled'}>
            <span class="ico">${ICON[q.icon] || ''}</span><span><b>${q.text}</b>${q.note || ''}</span>
          </button>`,
        )
        .join('') || '<p class="note">Walk about, and see what turns up.</p>';
    $$(page, '[data-i]').forEach((b, i) => {
      b.onclick = () => {
        ui.snd('tap');
        L[i].run?.();
      };
    });
  };
  page.addEventListener('click', async e => {
    if (e.target.closest('[data-map]')) {
      ui.snd('tap');
      return openMap(ui);
    }
    const i = e.target.closest('[data-swap]')?.dataset.swap;
    if (i === undefined) return;
    ui.snd('tap');
    const w = W.list[i];
    if (s.tufts < SWAP) {
      await ui.ask('Not enough tufts', `Wishing for something else costs ${SWAP} tufts.`, 'OK', '');
      return;
    }
    const sure = await ui.ask(
      'Wish for something else?',
      `\u201c${W.text(w)}\u201d leaves the list. This costs ${SWAP} tufts.`,
      'Swap it',
      'Keep it',
    );
    if (!sure || !W.swap(w)) return;
    G.loot.pay({ tufts: SWAP });
    draw();
  });
  ui.open(page, { enter: draw });
}
