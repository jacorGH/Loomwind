// DYE HOUSE — new colors for your cloak and for any of your kin, with the kin on the 3D stage.
import { ICON } from './icons.js';
import { purse, price } from './purse.js';
import { DYES, Human } from '../kin/human.js';
import { KIN_DYES, dyed, dip } from '../game/dyes.js';
import { cssColor } from '../kin/elements.js';
import { elementOf } from '../kin/genome.js';
import { settings } from '../core/save.js';
import { $, $$, el, esc } from '../core/util.js';

export function openDyes(ui) {
  const G = ui.G,
    s = G.save,
    stage = ui.stage;
  let tab = 'kin',
    kin = G.skein[0]?.kin || s.kin[0],
    pot = null; // the dye you are looking at; '' = its own colors
  const page = el(
    'div',
    'screen kin dyeing',
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2>Dye house</h2><span class="own"></span>
    </header>
    <div class="gap"></div>
    <div class="panel cloth">
      <div class="seg" role="group" aria-label="What to dye">
        <button data-tab="kin">Kin</button><button data-tab="cloak">Cloak</button>
      </div>
      <div class="list"></div>
      <div class="pots"></div>
      <p class="which"></p>
      <button class="btn" data-dip></button>
    </div>`,
  );
  const own = purse(s, true);
  own.classList.add('float');
  $(page, '.own').replaceWith(el('span'));
  $(page, 'header').after(own);

  const cloaks = Object.entries(DYES).map(([id, d]) => ({ id, ...d }));
  const swatch = (d, a, b, on, have) =>
    `<button class="pot ${on ? 'on' : ''} ${have ? 'have' : ''}" data-p="${d.id}" aria-label="${d.name}" style="--a:${cssColor(a)};--b:${cssColor(b)}"></button>`;
  const hoops = new Map();
  for (const k of s.kin) {
    const h = ui.hoop(k, {
      tap: () => {
        ui.snd('tap');
        kin = k;
        pot = null;
        show();
        draw();
      },
    });
    hoops.set(k, h);
    $(page, '.list').append(h);
  }

  const show = () => {
    stage.clear();
    if (tab === 'cloak') {
      const c = DYES[pot ?? settings.cloak] || DYES.weld;
      stage.guest(new Human({ ...c, ghost: true }));
      return stage.tint('prism');
    }
    const d = KIN_DYES.find(q => q.id === pot),
      look = pot === null ? kin : { ...kin, gene: { ...kin.gene, colors: dyed(kin.gene, d) } };
    stage.put('solo', look);
    stage.tint(elementOf(kin));
  };
  const draw = () => {
    own.fill();
    $$(page, '[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $(page, '.list').hidden = tab !== 'kin';
    page.classList.toggle('cloaks', tab === 'cloak');
    for (const [k, h] of hoops) h.classList.toggle('on', k === kin);
    const go = $(page, '[data-dip]'),
      which = $(page, '.which');
    if (tab === 'kin') {
      const g = kin.gene,
        n = g.natural || g.colors,
        now = g.dye || '',
        list = [{ id: '', name: 'Its own colors', ...n, cost: {} }, ...KIN_DYES];
      $(page, '.pots').innerHTML = list
        .map(d => swatch(d, d.base, d.accent, (pot ?? now) === d.id, true))
        .join('');
      const d = list.find(q => q.id === (pot ?? now));
      which.textContent = d.name;
      const same = pot === null || pot === now;
      go.disabled = same || !G.loot.has(d.cost);
      go.innerHTML = same
        ? `${esc(kin.name)} wears this`
        : `Dye ${esc(kin.name)} ${price(d.cost, s)}`;
    } else {
      const at = pot ?? settings.cloak;
      $(page, '.pots').innerHTML = cloaks
        .map(d => swatch(d, d.cloak, d.hem, at === d.id, !d.cost || s.dyes.includes(d.id)))
        .join('');
      const d = cloaks.find(q => q.id === at),
        have = !d.cost || s.dyes.includes(d.id);
      which.textContent = d.name;
      go.disabled = at === settings.cloak || (!have && !G.loot.has(d.cost));
      go.innerHTML =
        at === settings.cloak ? 'You wear this' : have ? 'Wear it' : `Dye it ${price(d.cost, s)}`;
    }
  };
  const dipIt = () => {
    if (tab === 'kin') {
      const d = KIN_DYES.find(q => q.id === pot) || null;
      if (d && !G.loot.pay(d.cost)) return;
      dip(kin, d);
      const c = G.skein.find(q => q.kin === kin);
      c?.setBody();
      G.village.leave();
      G.village.settle();
      G.hud.hk = '';
      $(hoops.get(kin), 'img').src = ui.P.of(kin);
      G.tell('dyed', kin);
    } else {
      const d = cloaks.find(q => q.id === pot);
      if (d.cost && !s.dyes.includes(d.id)) {
        if (!G.loot.pay(d.cost)) return;
        s.dyes.push(d.id);
        G.tell('dyed', null);
      }
      settings.cloak = d.id;
      ui.app.applySettings('cloak');
    }
    ui.snd('stitch');
    G.haptic([10, 40, 20]);
    G.store();
    pot = null;
    show();
    draw();
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    const t = e.target.closest('[data-tab]')?.dataset.tab,
      p = e.target.closest('[data-p]')?.dataset.p;
    if (t && t !== tab) {
      tab = t;
      pot = null;
      ui.snd('tap');
      show();
      draw();
    }
    if (p !== undefined) {
      pot = p;
      ui.snd('tap');
      show();
      draw();
    }
    if (e.target.closest('[data-dip]')) dipIt();
  };
  ui.open(page, {
    enter: () => {
      stage.show('solo');
      show();
      draw();
      ui.aimStage($(page, '.gap'));
    },
    exit: () => stage.hide(),
  });
}
