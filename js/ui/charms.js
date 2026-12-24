// CHARMS — the box they lie in, the three on your cloak, and the bench where Corrow makes new ones.
import { ICON, icon } from './icons.js';
import { purse, price } from './purse.js';
import { CHARMS, CHARM_SLOTS, charmById } from '../game/charms.js';
import { $, $$, el } from '../core/util.js';

export function openCharms(ui) {
  const G = ui.G,
    s = G.save,
    bench = !!s.built.bench;
  let at = s.worn[0] || s.charms[0] || CHARMS[0].id;
  const page = el(
    'div',
    'screen sheet charms',
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2>${bench ? 'Charm bench' : 'Charms'}</h2><span class="own"></span>
    </header>
    <div class="weft scroll">
      <h3>On your cloak</h3>
      <div class="worn"></div>
      <h3>In the box</h3>
      <div class="box"></div>
    </div>
    <div class="panel cloth">
      <div class="about scroll"></div>
      <div class="btns"><button class="btn" data-do></button></div>
    </div>`,
  );
  const own = purse(s, bench);
  $(page, '.own').replaceWith(own);
  const pin = (c, cls) =>
    `<button class="charm ${cls} ${c.id === at ? 'on' : ''}" data-c="${c.id}" aria-label="${c.name}">${ICON[c.icon]}</button>`;
  const known = c => s.charms.includes(c.id);

  const draw = () => {
    own.fill();
    let row = '';
    for (let i = 0; i < CHARM_SLOTS; i++)
      row += s.worn[i] ? pin(charmById(s.worn[i]), '') : '<span class="charm none"></span>';
    $(page, '.worn').innerHTML = row;
    $(page, '.box').innerHTML = CHARMS.map(c =>
      pin(c, known(c) ? (s.worn.includes(c.id) ? 'out' : '') : 'un'),
    ).join('');
    const c = charmById(at),
      have = known(c),
      worn = s.worn.includes(at),
      b = $(page, '[data-do]');
    let note = '';
    if (!have)
      note = c.make
        ? bench
          ? ''
          : 'Corrow could make this, if the village had a charm bench.'
        : 'Nobody can make this one. Look in bundles, or in a Long Night.';
    $(page, '.about').innerHTML =
      `<h3>${icon(c.icon)} ${c.name}</h3><p>${c.text}</p>${note ? `<p class="note">${note}</p>` : ''}`;
    b.disabled = !have && !(bench && c.make && G.loot.has(c.make));
    if (have)
      b.textContent = worn
        ? 'Take it off'
        : s.worn.length < CHARM_SLOTS
          ? 'Wear it'
          : `Wear it instead of ${charmById(s.worn[0]).name}`;
    else b.innerHTML = bench && c.make ? `Make it ${price(c.make, s)}` : 'Not found yet';
  };
  const act = () => {
    const c = charmById(at);
    if (!known(c)) {
      if (!bench || !c.make || !G.loot.pay(c.make)) return;
      s.charms.push(c.id);
      G.tell('charm', c.id);
      ui.snd('stitch');
      G.haptic([10, 40, 20]);
      if (s.worn.length < CHARM_SLOTS) s.worn.push(c.id);
    } else if (s.worn.includes(at)) {
      s.worn.splice(s.worn.indexOf(at), 1);
      ui.snd('close');
    } else {
      if (s.worn.length >= CHARM_SLOTS) s.worn.shift(); // the one you have worn the longest
      s.worn.push(at);
      ui.snd('button');
      G.haptic(10);
    }
    G.perks.refresh();
    G.store();
    draw();
    const b = $$(page, '.worn [data-c]').find(q => q.dataset.c === at);
    b?.animate([{ transform: 'scale(1.4)' }, { transform: 'none' }], { duration: 260 });
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    const c = e.target.closest('[data-c]')?.dataset.c;
    if (c) {
      at = c;
      ui.snd('tap');
      draw();
    }
    if (e.target.closest('[data-do]')) act();
  };
  ui.open(page, { enter: draw });
}
