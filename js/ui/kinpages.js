// KIN PAGES — your skein, a close look at one kin, and the pattern book.
import { ICON, icon } from './icons.js';
import { statLine } from './loom.js';
import { ELEMENTS, HYBRIDS, cssColor } from '../kin/elements.js';
import { SPECIES } from '../kin/species.js';
import { elementOf, stageOf, xpNeed, speciesGene, makeKin, GROWTH } from '../kin/genome.js';
import { MOVES, TRAITS, moveName } from '../game/moves.js';
import { FIGHT } from '../config.js';
import { HEARTS, NATURES, natureOf, nextHeart } from '../game/bonds.js';
import { openChart } from './chartpage.js';
import { $, clamp, el, esc } from '../core/util.js';

/* ============================== everyone you have ============================== */
export function openSkein(ui) {
  const G = ui.G,
    save = G.save;
  let incoming = null; // a kin waiting for someone to make room
  const page = ui.sheet(
    'Your skein',
    `<h3>Walking with you</h3>
    <div class="grid walk"></div>
    <h3>Resting at the Loom</h3>
    <div class="grid home"></div>
    <p class="note">Press and hold any hoop for a quick look.</p>`,
  );
  const walk = $(page, '.walk'),
    home = $(page, '.home');

  const swapFor = kin => {
    save.skein[save.skein.indexOf(kin.id)] = incoming.id;
    incoming = null;
    G.syncSkein();
    G.store();
    draw();
  };
  const draw = () => {
    walk.innerHTML = home.innerHTML = '';
    $(page, 'h3').textContent = incoming
      ? `Who makes room for ${incoming.name}?`
      : 'Walking with you';
    for (const id of save.skein) {
      const kin = save.kin.find(k => k.id === id);
      if (!kin) continue;
      const tap = () => {
        ui.snd('tap');
        if (incoming) swapFor(kin);
        else openKin(ui, kin);
      };
      walk.append(ui.hoop(kin, { tag: incoming ? 'Swap' : `Lv ${kin.level}`, tap }));
    }
    for (let i = save.skein.length; i < G.slots; i++)
      walk.append(el('div', 'hoop card vacant', `${ICON.plus}<span class="nm">Open</span>`));

    const resting = save.kin.filter(k => !save.skein.includes(k.id));
    for (const kin of resting) {
      const tap = () => {
        ui.snd('tap');
        openKin(ui, kin, () => (incoming = kin));
      };
      home.append(ui.hoop(kin, { tag: `Lv ${kin.level}`, tap }));
    }
    if (!resting.length)
      home.append(el('p', 'empty', 'Nobody yet. Kin you bind while your skein is full wait here.'));
  };
  ui.open(page, { enter: draw });
}

/* five hearts, and what kind of soul it is */
const heartRow = kin => {
  const n = kin.bond || 0,
    [name, text] = NATURES[natureOf(kin)];
  const heart = i =>
    `<i class="ic ${i < n ? 'on' : ''}" style="--f:${i === n ? Math.round(nextHeart(kin) * 100) : 0}%">${ICON.heart}</i>`;
  return `<p class="hearts" aria-label="${n} of ${HEARTS.length} hearts">${HEARTS.map((_, i) => heart(i)).join('')}
    <span><b>${name}.</b> ${text}</span></p>`;
};

/* ============================== one kin ============================== */
export function openKin(ui, kin, askForRoom) {
  const G = ui.G,
    save = G.save,
    stage = ui.stage,
    id = elementOf(kin),
    E = ELEMENTS[id],
    g = kin.gene,
    age = stageOf(kin.level),
    need = xpNeed(kin.level),
    grown = kin.level >= GROWTH.maxLevel,
    walking = () => save.skein.includes(kin.id);

  const next = grown ? 'Fully grown.' : `${need - kin.xp} more to level ${kin.level + 1}.`,
    later = age < 3 ? ` Grows again at level ${GROWTH.stageAt[age]}.` : '',
    echo = g.echo
      ? ` Then <b>${MOVES[g.echo].name}</b> follows on its own: ${MOVES[g.echo].text.toLowerCase()}`
      : '',
    traits = g.traits.map(t => `<h4>${TRAITS[t].name}</h4><p>${TRAITS[t].text}</p>`).join(''),
    origin = kin.parents
      ? `Woven from ${esc(kin.parents[0])} and ${esc(kin.parents[1])}.`
      : SPECIES[g.species[0]]?.about || '';

  const page = el(
    'div',
    'screen kin',
    `<header>
      <button class="round small" data-back aria-label="Back">${ICON.back}</button>
      <h2><button data-name>${esc(kin.name)}</button></h2><span></span>
    </header>
    <div class="gap"></div>
    <div class="panel cloth">
      <div class="about scroll">
        <p class="sub big" style="--c:${cssColor(E.color)}">${icon(id)} ${E.name}, level ${kin.level} ${GROWTH.stageNames[age - 1].toLowerCase()}</p>
        <div class="spindle xp"><i style="transform:scaleX(${grown ? 1 : clamp(kin.xp / need)})"></i></div>
        <p class="note">${next}${later}</p>
        ${G.army ? '' : heartRow(kin)}
        ${statLine(kin)}
        <h4>${moveName(id, g.move)}</h4>
        <p>${MOVES[g.move].text}${echo} ${E.blurb}.</p>
        ${traits}
        <p class="note">${origin}</p>
      </div>
      <div class="btns">
        <button class="btn" data-a="move"></button>
        <button class="btn ghost" data-a="treat">${icon('berry')}Treat</button>
        <button class="btn ghost" data-a="name">Rename</button>
        <button class="btn ghost" data-a="free">Release</button>
      </div>
    </div>`,
  );
  const label = () => {
    const b = $(page, '[data-a=move]');
    if (walking()) b.textContent = 'Rest at the Loom';
    else b.textContent = save.skein.length < G.slots ? 'Walk with me' : 'Swap in';
    b.disabled = walking() && save.skein.length < 2; // someone has to walk with you
    $(page, '[data-a=free]').disabled = save.kin.length < 2;
    const t = $(page, '[data-a=treat]');
    t.hidden = G.army || !save.built.garden;
    t.innerHTML = `${icon('berry')}Treat (${save.treats})`;
    t.disabled = save.treats < 1;
  };
  label();

  const rename = async () => {
    const v = await ui.askText('A name for this kin', kin.name);
    if (!v) return;
    kin.name = v;
    $(page, '[data-name]').textContent = v;
    G.hud.hk = '';
    G.hud.skein();
    G.store();
  };
  const move = () => {
    if (walking()) save.skein.splice(save.skein.indexOf(kin.id), 1);
    else if (save.skein.length < G.slots) save.skein.push(kin.id);
    else {
      askForRoom?.();
      return ui.back();
    }
    G.syncSkein();
    G.store();
    label();
  };
  const release = async () => {
    const sure = await ui.ask(
      `Release ${esc(kin.name)}?`,
      'It goes back to the forest for good, in full color.',
      'Release',
      'Keep',
      true,
    );
    if (!sure) return;
    save.kin = save.kin.filter(k => k !== kin);
    save.skein = save.skein.filter(k => k !== kin.id);
    G.syncSkein();
    G.store();
    ui.back();
  };
  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    if (e.target.closest('[data-name]')) return rename();
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    ui.snd('tap');
    if (a === 'treat' && G.bonds.treat(kin)) {
      ui.back();
      openKin(ui, kin, askForRoom); // with its new hearts and level
      stage.actors.solo?.rig.play('cheer', 1.2);
    }
    if (a === 'name') rename();
    if (a === 'move') move();
    if (a === 'free') release();
  };
  ui.open(page, {
    enter: () => {
      stage.show('solo');
      stage.clear();
      stage.put('solo', kin);
      stage.tint(id);
      ui.aimStage($(page, '.gap'));
      ui.app.audio.cry({ kin, scale: 1 }, 0.9);
    },
    exit: () => stage.hide(),
  });
}

/* ============================== pattern book ============================== */
export function openBook(ui) {
  const { blends, met, chart } = ui.G.save,
    found = id => blends[id] || blends['~' + id], // woven, or seen bursting in a fight
    color = id => cssColor(ELEMENTS[id].color),
    dyed = (id, text = '') => `<span style="color:${color(id)}">${icon(id)}${text}</span>`;

  const pair = id => {
    const [a, b] = ELEMENTS[id].pair,
      known = found(id);
    const text = known
      ? `In battle: ${FIGHT.reactions[id].name.toLowerCase()}. On a kin: ${ELEMENTS[id].blurb.toLowerCase()}.`
      : `${ELEMENTS[a].name} and ${ELEMENTS[b].name}`;
    return `<div class="pair ${known ? '' : 'un'}">
      <span class="eq"><i style="color:${color(a)}">${ICON[a]}</i><i style="color:${color(b)}">${ICON[b]}</i></span>
      <i class="res" style="color:${known ? color(id) : 'inherit'}">${known ? ICON[id] : ICON.help}</i>
      <span><b>${known ? ELEMENTS[id].name : 'Not found yet'}</b>${text}</span>
    </div>`;
  };
  const page = ui.sheet(
    'Pattern book',
    `<h3>What bursts together weaves together</h3>
    <p class="note">${HYBRIDS.filter(found).length} of ${HYBRIDS.length} pairs found.</p>
    <div class="pairs">${HYBRIDS.map(pair).join('')}</div>
    <h3>Who beats whom</h3>
    <p class="wheel">${['tide', 'ember', 'gale', 'stone', 'tide'].map(e => dyed(e, ELEMENTS[e].name)).join('<em>beats</em>')}</p>
    <h3>Every weave there is</h3>
    <button class="idea hot" data-chart><span class="ico">${ICON.chart}</span>
      <span><b>Weave chart</b>${Object.keys(chart).length} of 64 pairs woven</span></button>
    <h3>Kin of the forest</h3>
    <div class="folk"></div>
    <p class="note">Press and hold a kin you have bound to see it up close.</p>`,
  );
  for (const id in SPECIES) {
    const S = SPECIES[id],
      gene = speciesGene(id),
      bound = met[id + '!'],
      seen = bound || met[id];
    const text = bound
      ? `<i style="color:${color(elementOf(gene))}">${icon(elementOf(gene))}</i> ${S.about}`
      : seen
        ? 'Seen, but never bound.'
        : 'Somewhere out there.';
    const row = el(
      'div',
      'folkrow ' + (seen ? '' : 'un'),
      `<img alt="" src="${ui.P.get(gene, 2, !bound)}"><span><b>${seen ? S.name : 'Unknown'}</b>${text}</span>`,
    );
    if (bound) ui.hold($(row, 'img'), makeKin(gene, GROWTH.stageAt[1]));
    $(page, '.folk').append(row);
  }
  const button = $(page, '[data-chart]');
  button.onclick = () => {
    ui.snd('tap');
    openChart(ui);
  };
  // squads are woven by the dozen: the chart is for the story
  if (ui.G.army) {
    button.previousElementSibling.remove();
    button.remove();
  }
  ui.open(page);
}
