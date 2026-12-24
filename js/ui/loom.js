// THE LOOM — where two kin become one. The Merge lab on the title screen is the same page
// with every species to play with and nothing at stake.
import { ICON, icon } from './icons.js';
import { ELEMENTS, cssColor, threadsOf } from '../kin/elements.js';
import { SPECIES } from '../kin/species.js';
import {
  elementOf,
  stageOf,
  statsOf,
  weave,
  pairSeed,
  speciesGene,
  makeKin,
  GROWTH,
  LOOK_COUNT,
} from '../kin/genome.js';
import { MOVES, TRAITS, moveName } from '../game/moves.js';
import { $, $$, el, esc } from '../core/util.js';

const LAB_LEVEL = 9; // the lab's kin are fully grown, so you can look at every stage

/* the four numbers of a kin, as a line of text */
export function statLine(kin) {
  const s = statsOf(kin),
    one = (name, value) => `<span>${name} <b>${value}</b></span>`;
  return `<p class="st">
    ${one('Health', Math.round(s.hp))}
    ${one('Power', Math.round(s.power))}
    ${one('Guard', Math.round(s.guard))}
    ${one('Speed', s.speed.toFixed(1))}
  </p>`;
}

export function openLoom(ui, lab) {
  const G = ui.G,
    stage = ui.stage,
    pool = lab ? Object.keys(SPECIES).map(id => makeKin(speciesGene(id), LAB_LEVEL)) : null,
    everyone = () => (lab ? pool : G.save.kin);
  let body = null,
    spirit = null,
    child = null, // what the two of them would become
    filling = 'body', // the slot your next tap fills
    look = 0, // which pattern of the same pair
    age = 0, // the growth stage on show, 0 = the one it would be born with
    busy = false; // the ceremony is running

  const page = el(
    'div',
    'screen loom' + (lab ? ' lab' : ''),
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2>${lab ? 'Merge lab' : 'The Loom'}</h2>
      <button class="btn ghost small again" hidden>${icon('dice')}Other look</button><span></span>
    </header>
    <div class="gap"></div>
    <div class="panel cloth">
      <div class="info scroll"></div>
      <div class="slots">
        <button class="slot" data-s="body"></button>
        <button class="round small" data-swap aria-label="Swap body and spirit">${ICON.swap}</button>
        <button class="slot" data-s="spirit"></button>
      </div>
      <div class="list"></div>
      <button class="btn weave" disabled>Weave</button>
    </div>`,
  );
  const info = $(page, '.info'),
    list = $(page, '.list'),
    button = $(page, '.weave'),
    again = $(page, '.again');

  /* ---------- drawing ---------- */
  const drawSlot = (name, kin, title, hint) => {
    const b = $(page, `[data-s=${name}]`);
    b.classList.toggle('on', filling === name);
    b.innerHTML = `<span class="hole">${kin ? `<img alt="" src="${ui.P.of(kin)}">` : ICON.plus}</span>
      <span class="lb"><b>${title}</b>${kin ? esc(kin.name) : hint}</span>`;
  };
  const describeChild = () => {
    const id = elementOf(child),
      E = ELEMENTS[id],
      g = child.gene;
    const ages = GROWTH.stageNames
      .map((n, i) => `<button data-g="${i + 1}" class="${age === i + 1 ? 'on' : ''}">${n}</button>`)
      .join('');
    const echo = g.echo ? `, echoed by <b>${MOVES[g.echo].name}</b>` : '';
    return `<div class="top">
        <h3>${esc(child.name)}</h3>
        <span class="sub" style="--c:${cssColor(E.color)}">${icon(id)} ${E.name}</span>
      </div>
      <div class="seg" role="group" aria-label="Growth stage">${ages}</div>
      <p><b>${moveName(id, g.move)}</b>${echo}. ${E.blurb}.</p>
      <p class="tr">${g.traits.map(t => `<span>${TRAITS[t].name}</span>`).join('')}</p>
      ${statLine(child)}`;
  };
  const describeChoice = one => {
    const next = one
      ? `Now choose the ${body ? 'spirit' : 'body'}.`
      : 'The first gives the body, the second gives the spirit. Swap them and you get someone else.';
    return `<div class="top"><h3>${one ? esc(one.name) : 'Choose two kin'}</h3></div><p>${next}</p>`;
  };
  const draw = () => {
    const pair = body && spirit;
    drawSlot('body', body, 'Body', 'gives the shape and the move');
    drawSlot('spirit', spirit, 'Spirit', 'gives color, features and an echo');
    $(page, '[data-swap]').disabled = !body && !spirit;
    if (!pair) look = 0;
    child = !pair
      ? null
      : lab
        ? weave(body, spirit, pairSeed(body, spirit), { look })
        : G.child(body, spirit, look);
    again.hidden = !pair || !(lab || G.village.level('loom'));
    again.nextElementSibling.hidden = !again.hidden;
    if (child && !age) age = stageOf(child.level);
    // the 3D stage: the two parents with their child between them, or whoever you have picked so far
    stage.put('body', pair ? body : null);
    stage.put('spirit', pair ? spirit : null);
    stage.put('child', child, { stage: age || 1 });
    stage.put('solo', pair ? null : body || spirit);
    stage.mode = pair ? 'loom' : 'solo';
    const one = child || body || spirit;
    stage.tint(one ? elementOf(one) : 'prism');
    info.innerHTML = child ? describeChild() : describeChoice(one);
    button.disabled = !child;
    button.textContent = child ? `Weave ${child.name}` : 'Weave';
    for (const h of $$(list, '.hoop')) {
      h.classList.toggle('on', h.kin === body || h.kin === spirit);
      $(h, '.tag').textContent = h.kin === body ? 'Body' : h.kin === spirit ? 'Spirit' : '';
    }
    ui.reAim(); // the panel has a new height now
  };

  /* ---------- choosing ---------- */
  const nextSlot = () => (!body ? 'body' : !spirit ? 'spirit' : filling);
  const choose = kin => {
    if (busy) return;
    ui.snd('tap');
    if (kin === body) {
      body = null;
      filling = 'body';
    } else if (kin === spirit) {
      spirit = null;
      filling = 'spirit';
    } else {
      if (filling === 'body') body = kin;
      else spirit = kin;
      filling = nextSlot();
    }
    if (!lab || !body || !spirit) age = 0;
    draw();
  };
  const fill = () => {
    list.innerHTML = '';
    const walking = k => G.save.skein.includes(k.id),
      kin = [...everyone()];
    if (!lab) kin.sort((a, b) => walking(b) - walking(a));
    for (const k of kin) {
      const h = ui.hoop(k, { tag: ' ', tap: choose });
      h.kin = k;
      $(h, '.nm').textContent = lab ? k.name : `${k.name} ${k.level}`;
      list.append(h);
    }
    if (kin.length < 2)
      list.append(el('p', 'empty', 'Bind another wild kin first. The Loom needs two.'));
  };

  /* ---------- weaving ---------- */
  const weaveThem = async () => {
    if (!lab) {
      const sure = await ui.ask(
        `Weave ${esc(child.name)}?`,
        `${esc(body.name)} and ${esc(spirit.name)} become one. Neither can be unwoven afterwards.`,
        'Weave them',
        'Not yet',
      );
      if (!sure) return;
    }
    busy = true;
    page.classList.add('busy');
    ui.app.haptic(20);
    ui.snd('weave');
    age = stageOf(child.level);
    if (!lab) {
      stage.put('child', null);
      stage.put('child', child, { stage: age });
    }
    stage.view = { y0: 0.08, y1: 0.92, x: 0.5, w: 1 };
    const words = el('div', 'reveal');
    page.append(words);
    await stage.ceremony(() => {
      ui.snd('reveal');
      ui.app.haptic([20, 40, 60]);
      const id = elementOf(child),
        E = ELEMENTS[id],
        from = threadsOf(id).map(t => ELEMENTS[t].name);
      stage.tint(id);
      words.innerHTML = `<h2>${esc(child.name)}</h2>
        <p style="--c:${cssColor(E.color)}">${icon(id)} ${E.name}${from.length > 1 ? `, woven from ${from.join(from.length > 2 ? ', ' : ' and ')}` : ''}</p>`;
      void words.offsetWidth;
      words.classList.add('in');
    });
    const made = lab ? child : G.weaveKin(body, spirit, look).child;
    if (lab) pool.push(made);
    await new Promise(done => {
      const b = el('button', 'btn', lab ? 'Keep weaving' : 'Welcome it');
      b.onclick = () => {
        ui.snd('tap');
        done();
      };
      words.append(b);
    });
    words.remove();
    busy = false;
    page.classList.remove('busy');
    if (!lab) return welcome(made);
    // in the lab the newcomer becomes the next body, so you can keep going
    body = made;
    spirit = null;
    filling = 'spirit';
    age = 0;
    ui.aimStage($(page, '.gap'));
    fill();
    draw();
    list.scrollLeft = 1e5;
  };
  const welcome = made => {
    stage.clear();
    ui.back();
    G.fight.later(0.5, () => {
      const c = G.skein.find(s => s.kin === made);
      if (!c) return;
      c.rig.play('cheer', 1.4);
      ui.app.audio.cry(c, 1.2);
    });
  };

  again.onclick = () => {
    if (busy) return;
    look = (look + 1) % LOOK_COUNT;
    ui.snd('swish');
    age = age || 1;
    draw();
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    if (busy) return;
    const slot = e.target.closest('[data-s]'),
      grow = e.target.closest('[data-g]');
    if (slot) {
      // tapping a slot makes it the one to fill; with a pair on the Loom it also empties it
      ui.snd('tap');
      filling = slot.dataset.s;
      if (body && spirit) {
        if (filling === 'body') body = null;
        else spirit = null;
      }
      draw();
    }
    if (grow) {
      ui.snd('tap');
      age = +grow.dataset.g;
      draw();
    }
    if (e.target.closest('[data-swap]')) {
      ui.snd('tap');
      [body, spirit] = [spirit, body];
      filling = nextSlot();
      if (!lab) age = 0;
      draw();
    }
    if (e.target === button && child) weaveThem();
  };
  ui.open(page, {
    back: () => !busy,
    enter: () => {
      stage.show('loom');
      ui.aimStage($(page, '.gap'));
      fill();
      draw();
    },
    exit: () => stage.hide(),
  });
}
