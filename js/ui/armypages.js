// ARMY PAGES — the squads you lead, weaving two of them together, and the end of Giants mode.
import { ICON, icon } from './icons.js';
import { statLine } from './loom.js';
import { giftLine } from '../army/tale.js';
import { ELEMENTS, cssColor, threadsOf } from '../kin/elements.js';
import { elementOf, stageOf, xpNeed, GROWTH } from '../kin/genome.js';
import { TRAITS } from '../game/moves.js';
import { $, $$, clamp, el, esc, listOf } from '../core/util.js';

/* ============================== every squad ============================== */
export function openSquads(ui) {
  const G = ui.G,
    A = G.army;
  const page = ui.sheet(
    'Your army',
    `<p class="tally"></p><div class="squads"></div>
    <p class="note">Those who do not walk with you rest at the Loom. A whole squad levels up together,
      and grows at levels ${GROWTH.stageAt[1]} and ${GROWTH.stageAt[2]}.</p>`,
  );
  const list = $(page, '.squads');
  const draw = () => {
    $(page, '.tally').innerHTML =
      `${icon('flock')} <b>${A.out}</b> of ${A.cap} walk with you${A.resting ? `, ${A.resting} rest at the Loom` : ''}`;
    list.innerHTML = '';
    for (const s of A.squads) {
      const k = s.kin,
        top = k.level >= GROWTH.maxLevel,
        row = el(
          'div',
          'squadrow',
          `<span class="pic"></span>
          <span class="who">
            <b>${esc(s.name)}s</b>
            <span class="sub" style="--c:${s.color}">${icon(s.el)} Level ${s.level}</span>
            <span class="spindle xp"><i style="transform:scaleX(${top ? 1 : clamp(k.xp / xpNeed(k.level))})"></i></span>
          </span>
          <span class="steps">
            <button class="round small" data-by="-1" aria-label="One fewer ${esc(s.name)}">${ICON.minus}</button>
            <b>${s.out}</b>
            <button class="round small" data-by="1" aria-label="One more ${esc(s.name)}">${ICON.plus}</button>
          </span>
          <small>${GROWTH.stageNames[s.stage - 1]}, ${k.rest ? `${k.rest} more at the Loom` : 'all with you'}. ${s.gift}</small>`,
        );
      $(row, '.pic').append(ui.hoop(k, { tap: () => (ui.snd('tap'), A.choose(s)) }));
      for (const b of $$(row, '[data-by]')) {
        const by = +b.dataset.by;
        b.disabled = G.fighting || (by < 0 ? !s.out || A.out <= 1 : !k.rest || A.out >= A.cap);
        b.onclick = () => {
          ui.snd('tap');
          A.setOut(s, s.out + by);
          draw();
        };
      }
      list.append(row);
    }
    if (!A.squads.length) list.append(el('p', 'empty', 'Nobody follows you yet.'));
  };
  ui.open(page, { enter: draw });
}

/* ============================== weaving squads ============================== */
export function openSquadLoom(ui) {
  const G = ui.G,
    A = G.army,
    stage = ui.stage;
  let body = null,
    spirit = null,
    child = null,
    pairs = 1,
    filling = 'body',
    age = 0,
    busy = false;
  const have = s => s.out + s.kin.rest;
  const page = el(
    'div',
    'screen loom squadloom',
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2>The Loom</h2><span></span>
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
      <div class="many">
        <button class="round small" data-n="-1" aria-label="Fewer pairs">${ICON.minus}</button>
        <button class="btn weave" disabled>Weave</button>
        <button class="round small" data-n="1" aria-label="More pairs">${ICON.plus}</button>
      </div>
    </div>`,
  );
  const info = $(page, '.info'),
    list = $(page, '.list'),
    button = $(page, '.weave');

  const drawSlot = (name, s, title, hint) => {
    const b = $(page, `[data-s=${name}]`);
    b.classList.toggle('on', filling === name);
    b.innerHTML = `<span class="hole">${s ? `<img alt="" src="${ui.P.of(s.kin)}">` : ICON.plus}</span>
      <span class="lb"><b>${title}</b>${s ? `${esc(s.name)}s, ${have(s)}` : hint}</span>`;
  };
  const describe = () => {
    const id = elementOf(child),
      E = ELEMENTS[id],
      ages = GROWTH.stageNames
        .map(
          (n, i) => `<button data-g="${i + 1}" class="${age === i + 1 ? 'on' : ''}">${n}</button>`,
        )
        .join('');
    return `<div class="top">
        <h3>${esc(child.name)}</h3>
        <span class="sub" style="--c:${cssColor(E.color)}">${icon(id)} ${E.name}, level ${child.level}</span>
      </div>
      <div class="seg" role="group" aria-label="Growth stage">${ages}</div>
      <p>Two become one, and it bites and carries for both. ${giftLine(threadsOf(id))}</p>
      <p class="tr">${child.gene.traits.map(t => `<span>${TRAITS[t].name}</span>`).join('')}</p>
      ${statLine(child)}`;
  };
  const draw = () => {
    const both = body && spirit,
      most = both ? A.pairs(body, spirit) : 0;
    child = both ? A.preview(body, spirit) : null;
    pairs = clamp(pairs, 1, Math.max(1, most));
    if (child && !age) age = stageOf(child.level);
    drawSlot('body', body, 'Body', 'gives the shape');
    drawSlot('spirit', spirit, 'Spirit', 'gives color and features');
    $(page, '[data-swap]').disabled = !body && !spirit;
    stage.put('body', both ? body.kin : null);
    stage.put('spirit', both ? spirit.kin : null);
    stage.put('child', child, { stage: age || 1 });
    stage.put('solo', both ? null : (body || spirit)?.kin || null);
    stage.mode = both ? 'loom' : 'solo';
    const one = child || (body || spirit)?.kin;
    stage.tint(one ? elementOf(one) : 'prism');
    info.innerHTML = child
      ? describe()
      : `<div class="top"><h3>${one ? `${esc(one.name)}s` : 'Choose two squads'}</h3></div>
        <p>${
          A.squads.length < 2
            ? 'The Loom needs two kinds. Carry home a cocoon of another kind first.'
            : one
              ? `Now choose the ${body ? 'spirit' : 'body'}.`
              : 'They are woven two by two: one of each becomes a new kinling, stronger than both.'
        }</p>`;
    button.disabled = !child || !most;
    button.textContent = child ? `Weave ${pairs} ${child.name}${pairs > 1 ? 's' : ''}` : 'Weave';
    $(page, '[data-n="-1"]').disabled = !child || pairs <= 1;
    $(page, '[data-n="1"]').disabled = !child || pairs >= most;
    for (const h of $$(list, '.hoop')) {
      h.classList.toggle('on', h.s === body || h.s === spirit);
      $(h, '.tag').textContent = h.s === body ? 'Body' : h.s === spirit ? 'Spirit' : '';
    }
  };
  const next = () => (!body ? 'body' : !spirit ? 'spirit' : filling);
  const choose = s => {
    if (busy) return;
    ui.snd('tap');
    if (s === body) [body, filling] = [null, 'body'];
    else if (s === spirit) [spirit, filling] = [null, 'spirit'];
    else {
      if (filling === 'body') body = s;
      else spirit = s;
      filling = next();
      if (body && spirit) pairs = Math.max(1, Math.floor(A.pairs(body, spirit) / 2));
    }
    age = 0;
    draw();
  };
  const fill = () => {
    list.innerHTML = '';
    for (const s of A.squads) {
      const h = ui.hoop(s.kin, { tag: ' ', tap: () => choose(s) });
      h.s = s;
      $(h, '.nm').textContent = `${s.name} \u00d7${have(s)}`;
      list.append(h);
    }
  };
  const weaveThem = async () => {
    busy = true;
    page.classList.add('busy');
    ui.app.haptic(20);
    ui.snd('weave');
    age = stageOf(child.level);
    stage.put('child', null);
    stage.put('child', child, { stage: age });
    stage.view = { y0: 0.08, y1: 0.92, x: 0.5, w: 1 };
    const words = el('div', 'reveal');
    page.append(words);
    await stage.ceremony(() => {
      ui.snd('reveal');
      ui.app.haptic([20, 40, 60]);
      const id = elementOf(child),
        E = ELEMENTS[id];
      stage.tint(id);
      words.innerHTML = `<h2>${pairs} ${esc(child.name)}${pairs > 1 ? 's' : ''}</h2>
        <p style="--c:${cssColor(E.color)}">${icon(id)} ${E.name}</p>`;
      void words.offsetWidth;
      words.classList.add('in');
    });
    A.weave(body, spirit, pairs);
    await new Promise(done => {
      const b = el('button', 'btn', 'Welcome them');
      b.onclick = () => (ui.snd('tap'), done());
      words.append(b);
    });
    busy = false;
    stage.clear();
    ui.back();
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    if (busy) return;
    const slot = e.target.closest('[data-s]'),
      grow = e.target.closest('[data-g]'),
      n = e.target.closest('[data-n]');
    if (slot) {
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
    if (n && !n.disabled) {
      ui.snd('tap');
      pairs += +n.dataset.n;
      draw();
    }
    if (e.target.closest('[data-swap]')) {
      ui.snd('tap');
      [body, spirit] = [spirit, body];
      filling = next();
      age = 0;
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

/* ============================== the end of this slice ============================== */
export function armyEnding(ui) {
  const { stats, played } = ui.G.save,
    A = ui.G.army,
    one = (name, n) => `<span>${name} <b>${n}</b></span>`,
    tied = A.giants.filter(g => !g.won).map(g => g.def.name);
  const page = el(
    'div',
    'screen pause end',
    `<div class="cloth">
      <h2>The giants are free</h2>
      <p>Treadle, Mordant and Thrum walk the forest again, and not one of them has stepped on anybody.
        ${A.cap} kinlings can follow you now.</p>
      <p class="st">
        ${one('Army', A.out + A.resting)}
        ${one('Thrown', stats.thrown)}
        ${one('Carried home', stats.carried)}
        ${one('Woven', stats.woven)}
        ${one('Minutes', Math.max(1, Math.round(played / 60)))}
      </p>
      <p class="note">${
        tied.length
          ? `${listOf(tied)} ${tied.length > 1 ? 'are' : 'is'} still tied down, out in the far glades. Bring everybody.`
          : 'Any of them will spar with you, if you ask.'
      } Thank you for playing.</p>
      <button class="btn">Keep exploring</button>
    </div>`,
  );
  $(page, '.btn').onclick = () => ui.back();
  ui.open(page);
}
