// NIGHT PAGES — the way in, the cards you choose from between two rooms, and the morning after.
import { ICON, icon } from './icons.js';
import { purse, price, some } from './purse.js';
import { boonById } from '../game/boons.js';
import { Night, lentTonight, today } from '../game/night.js';
import { NIGHT } from '../config.js';
import { $, el } from '../core/util.js';

const GUARD = 420; // taps are ignored this long after the cards appear: your thumb may still be fighting

/* ---------- choose a card ----------
   o: title, text, doors (narrower cards), more: { icon, text } for a second button,
   cards: [{ icon, name, text, note, color, price, off, shine }]
   Resolves to the number of the card, or 'more'. There is no way back out of it. */
export function openCards(ui, o) {
  return new Promise(res => {
    const G = ui.G,
      s = G.save;
    const card = (c, i) => {
      const poor = c.price && !G.loot.has(c.price);
      return `<button class="pickcard ${c.shine ? 'shine' : ''} ${c.off || poor ? 'off' : ''}" data-i="${i}" style="--c:${c.color || '#f3e7cb'}">
        <span class="medal">${icon(c.icon)}</span>
        <span class="txt"><b>${c.name}</b>${c.text}
          ${c.off ? `<em>${c.off}</em>` : c.price ? `<em>${price(c.price, s)}</em>` : c.note ? `<em>${c.note}</em>` : ''}</span>
      </button>`;
    };
    const page = el(
      'div',
      `screen picks ${o.doors ? 'doors' : ''}`,
      `<div class="head"><h2>${o.title}</h2>${o.text ? `<p>${o.text}</p>` : ''}</div>
      <div class="cards n${o.cards.length}">${o.cards.map(card).join('')}</div>
      ${o.more ? `<button class="btn ghost small" data-more>${icon(o.more.icon)}${o.more.text}</button>` : ''}`,
    );
    if (o.cards.some(c => c.price)) $(page, '.head').append(purse(s));
    let gone = false;
    const done = v => {
      if (gone) return;
      gone = true;
      const b = v === 'more' ? null : $(page, `[data-i="${v}"]`);
      ui.snd(v === 'more' ? 'tap' : 'boon');
      G.haptic(v === 'more' ? 8 : [10, 30, 20]);
      b?.classList.add('taken');
      setTimeout(
        () => {
          page.back = null;
          ui.closeAll();
          ui.app.onScreensClosed();
          res(v);
        },
        b ? 330 : 60,
      );
    };
    page.onclick = e => {
      if (performance.now() - page.since < GUARD) return;
      if (e.target.closest('[data-more]')) return done('more');
      const b = e.target.closest('[data-i]');
      if (!b) return;
      if (b.classList.contains('off')) {
        ui.snd('no');
        b.animate(
          [0, -7, 6, -3, 0].map(x => ({ transform: `translateX(${x}px)` })),
          { duration: 240 },
        );
        return;
      }
      done(+b.dataset.i);
    };
    ui.open(page, { back: () => false });
  });
}

/* ---------- the way in ---------- */
export function openNight(ui) {
  const G = ui.G,
    s = G.save,
    N = s.night,
    run = N.run && (!N.run.tonight || N.run.day === today()) ? N.run : null,
    lent = lentTonight(Math.max(5, s.level)),
    best = N.day === today() ? N.dayBest : 0,
    gift = NIGHT.dayGift,
    got = N.day === today() && N.dayGift;
  const page = ui.sheet(
    'The Long Night',
    `<p class="lead">Room after room in the dark, with a gift after every one. It is never the same twice.
      If you fall, you wake up at the Moon door, and you keep every tuft.</p>
    ${N.best ? `<p class="bestline">${icon('moon')} Your best: <b>${N.best} ${N.best === 1 ? 'room' : 'rooms'}</b></p>` : ''}
    ${
      run
        ? `<button class="btn" data-go="on">Carry on, room ${run.depth + (run.waiting ? 1 : 0)}</button>
           <button class="btn ghost" data-go="new">Start a new night</button>`
        : `<button class="btn" data-go="new">Enter the night</button>`
    }
    <h3>Tonight\u2019s pattern</h3>
    <p>The same rooms for everyone, new every day, with three kin on loan.</p>
    <div class="lent"></div>
    <p class="note">${
      got
        ? `You have had today\u2019s gift. Best today: ${best} rooms.`
        : `Clear ${gift.room} rooms for ${gift.moon} moonthread and ${gift.tufts} tufts.${best ? ` Best today: ${best}.` : ''}`
    }</p>
    <button class="btn ghost" data-go="tonight">Walk tonight\u2019s pattern</button>`,
  );
  page.classList.add('nightpage');
  for (const k of lent) $(page, '.lent').append(ui.hoop(k, { tag: `Lv ${k.level}` }));
  page.addEventListener('click', async e => {
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (!go) return;
    ui.snd('tap');
    if (go !== 'on' && run) {
      const sure = await ui.ask(
        'Leave the other night?',
        `You are still in room ${run.depth}. Starting again ends that walk.`,
        'Start again',
        'Not yet',
      );
      if (!sure) return;
    }
    ui.closeAll();
    ui.app.onScreensClosed();
    new Night(G, go === 'on' ? { run } : { tonight: go === 'tonight' }).begin();
  });
  ui.open(page);
}

/* ---------- in the middle of it: what you carry ---------- */
const boonRow = b => {
  const q = boonById(b.id);
  return `<div class="boonrow r${q.rare}"><span class="ico">${ICON[q.icon]}</span>
    <span><b>${q.name}${b.rank > 1 ? ` \u00d7${b.rank}` : ''}</b>${q.text}</span></div>`;
};
export function openRun(ui) {
  const G = ui.G,
    N = G.night;
  const page = ui.sheet(
    `Room ${N.depth}`,
    `<h3>Your boons</h3>
    ${N.boons.map(boonRow).join('') || '<p class="note">None yet. There is one behind every room.</p>'}
    <div class="btns"><button class="btn ghost" data-end>End the night here</button></div>
    <p class="note center">You keep everything you found.</p>`,
  );
  $(page, '[data-end]').onclick = async () => {
    ui.snd('tap');
    const sure = await ui.ask(
      'Turn back?',
      'The night ends here, and you wake at the Moon door.',
      'Turn back',
      'Stay',
    );
    if (!sure) return;
    ui.closeAll();
    ui.app.onScreensClosed();
    N.over(false, 'You turn back');
  };
  ui.open(page);
}

/* ---------- the morning after ---------- */
export function openMorning(ui, o) {
  const minutes = Math.max(1, Math.round(o.time / 60)),
    head =
      o.best && o.rooms
        ? 'Further than ever'
        : o.won
          ? 'You walked the whole night'
          : 'The night is over';
  const page = el(
    'div',
    'screen pause morning',
    `<div class="cloth">
      <h2>${head}</h2>
      <p class="big">${o.rooms} <small>${o.rooms === 1 ? 'room' : 'rooms'}</small></p>
      <p class="st">
        <span>Calmed <b>${o.calmed}</b></span><span>Best chain <b>${o.chain}</b></span><span>Minutes <b>${minutes}</b></span>
      </p>
      <p class="haul">${some('tufts', '+' + (o.tufts + (o.first ? o.gift.tufts : 0)))}${o.moon || o.first ? some('moon', '+' + (o.moon + (o.first ? o.gift.moon : 0))) : ''}</p>
      ${o.first ? '<p class="note">With tonight\u2019s gift. Come back tomorrow for a new pattern.</p>' : ''}
      <div class="boonline">${o.boons.map(b => `<span class="r${boonById(b.id).rare}" aria-label="${boonById(b.id).name}">${ICON[boonById(b.id).icon]}${b.rank > 1 ? `<i>${b.rank}</i>` : ''}</span>`).join('')}</div>
      <div class="btns">
        <button class="btn ghost" data-a="home">Stay here</button>
        <button class="btn" data-a="again">Go again</button>
      </div>
    </div>`,
  );
  page.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a || performance.now() - page.since < GUARD) return;
    ui.snd('tap');
    ui.closeAll();
    ui.app.onScreensClosed();
    if (a === 'again') new Night(ui.G, { tonight: o.tonight }).begin();
  };
  ui.open(page, { back: () => (ui.closeAll(), ui.app.onScreensClosed(), false) });
  if (o.best) ui.snd('wish');
}
