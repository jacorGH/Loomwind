// SCREENS — the title, the pause menu, settings and the other full-page panels.
// The Loom has its own file (loom.js), and so do the pages about your kin (kinpages.js).
import * as THREE from '../three.js';
import { ICON, icon } from './icons.js';
import { openLoom } from './loom.js';
import { openSkein, openBook } from './kinpages.js';
import { openSquads, openSquadLoom } from './armypages.js';
import { ELEMENTS, cssColor } from '../kin/elements.js';
import { SPECIES } from '../kin/species.js';
import { DYES } from '../kin/human.js';
import { elementOf, weave, speciesGene, makeKin, GROWTH } from '../kin/genome.js';
import { MOVES, moveName } from '../game/moves.js';
import { giftLine } from '../army/tale.js';
import { VERSION, TITLE, ARMY } from '../config.js';
import {
  settings,
  saveSettings,
  eraseGames,
  loadGame,
  loadArmy,
  shareCopy,
  lookIn,
  loadCopy,
} from '../core/save.js';
import { $, $$, el, esc, isIOS, standalone, angleTo } from '../core/util.js';
import { groundHeight } from '../world/ground.js';

const HOLD = 420; // how long a press-and-hold takes, in milliseconds
const GUARD = 350; // taps just outside a new panel are ignored for this long

export class Screens {
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.stack = [];
    this.cur = null;
  }
  get G() {
    return this.app.G;
  }
  get P() {
    return this.app.portraits;
  }
  get stage() {
    return this.app.stage;
  }
  snd(name) {
    this.app.audio.play(name);
  }

  /* ============================== plumbing ============================== */

  /* put a page on top. o.back can return false to stay, o.enter and o.exit run as it comes and goes */
  open(page, o = {}) {
    if (this.cur && !o.keep) this.stack.push(this.cur);
    if (this.cur) this.cur.hidden = true;
    this.cur = page;
    page.since = performance.now();
    page.back = o.back;
    page.enter = o.enter;
    page.exit = o.exit;
    this.root.append(page);
    void page.offsetWidth;
    page.classList.add('in');
    o.enter?.();
    if (!o.quiet) this.snd('open');
    return page;
  }
  back() {
    const page = this.cur;
    if (!page) return;
    if (page.back && page.back() === false) return;
    this.drop(page);
    this.snd('close');
    const under = this.stack.pop();
    this.cur = under || null;
    if (under) {
      under.hidden = false;
      under.enter?.(true);
    } else this.app.onScreensClosed();
  }
  drop(page) {
    page.exit?.();
    page.remove();
  }
  closeAll() {
    $$(this.root, '.modal').forEach(m => m.remove());
    if (this.cur) this.drop(this.cur);
    while (this.stack.length) this.drop(this.stack.pop());
    this.cur = null;
  }

  /* a full page with a back button, a title and a scrolling body */
  sheet(title, body) {
    const page = el(
      'div',
      'screen sheet',
      `<header>
        <button class="round small" data-back aria-label="Back">${ICON.back}</button>
        <h2>${title}</h2><span></span>
      </header>
      <div class="body scroll">${body}</div>`,
    );
    $(page, '[data-back]').onclick = () => this.back();
    return page;
  }

  /* press and hold a picture of a kin to see it up close. Returns a check: was the last press a hold? */
  hold(node, kin) {
    let timer = 0,
      held = false;
    node.addEventListener('pointerdown', () => {
      held = false;
      timer = setTimeout(() => {
        held = true;
        this.app.hud.peek(kin);
      }, HOLD);
    });
    const end = () => {
      clearTimeout(timer);
      if (held) this.app.hud.peek(null);
    };
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(n, end);
    return () => held;
  }

  /* a kin's portrait in an embroidery hoop. o.tap runs on a tap, o.tag is the small label */
  hoop(kin, o = {}) {
    const id = elementOf(kin),
      color = cssColor(ELEMENTS[id].color);
    const b = el(
      'button',
      'hoop card',
      `<img alt="" draggable="false" src="${this.P.of(kin)}">
      <span class="el" style="--c:${color}">${ICON[id]}</span>
      ${o.tag ? `<span class="tag">${o.tag}</span>` : ''}
      <span class="nm">${esc(kin.name)}</span>`,
    );
    b.style.setProperty('--c', color);
    const wasHeld = this.hold(b, kin);
    b.onclick = () => {
      if (!wasHeld()) o.tap?.(kin, b);
    };
    return b;
  }

  /* a yes-or-no question: resolves to true or false. Leave `no` empty for a plain message */
  ask(title, text, yes, no = 'Cancel', danger) {
    return new Promise(res => {
      const m = el(
        'div',
        'modal',
        `<div class="cloth">
          <h3>${title}</h3>
          <p>${text}</p>
          <div class="btns">
            ${no ? `<button class="btn ghost" data-no>${no}</button>` : ''}
            <button class="btn ${danger ? 'danger' : ''}" data-yes>${yes}</button>
          </div>
        </div>`,
      );
      m.onclick = e => {
        const yes = e.target.closest('[data-yes]');
        if (!yes && !e.target.closest('[data-no]')) return;
        this.snd('tap');
        m.remove();
        res(!!yes);
      };
      this.popUp(m, this.root);
      this.snd('open');
    });
  }

  /* ask for a short text: resolves to the text, or null */
  askText(title, value, max = 14) {
    return new Promise(res => {
      const m = el(
        'div',
        'modal',
        `<div class="cloth">
          <h3>${title}</h3>
          <input maxlength="${max}" autocapitalize="words" autocomplete="off" spellcheck="false" aria-label="${title}">
          <div class="btns">
            <button class="btn ghost">Cancel</button>
            <button class="btn">Save</button>
          </div>
        </div>`,
      );
      const input = $(m, 'input'),
        [n, y] = $$(m, 'button');
      input.value = value;
      const end = v => {
        input.blur();
        m.remove();
        scrollTo(0, 0);
        res(v);
      };
      n.onclick = () => end(null);
      y.onclick = () => end(input.value.trim() || null);
      input.onkeydown = e => {
        if (e.key === 'Enter') y.onclick();
      };
      this.popUp(m, this.root);
      setTimeout(() => input.focus(), 60);
    });
  }
  popUp(m, parent) {
    parent.append(m);
    void m.offsetWidth;
    m.classList.add('in');
  }

  /* point the 3D stage at an empty box in the layout, and let a thumb spin it */
  aimStage(box) {
    const aim = () => {
      const r = box.getBoundingClientRect(),
        W = innerWidth,
        H = innerHeight;
      this.stage.view = {
        y0: 1 - r.bottom / H,
        y1: 1 - r.top / H,
        x: (r.left + r.right) / 2 / W,
        w: r.width / W,
      };
    };
    aim();
    this.reAim = aim;
    let x = null;
    box.onpointerdown = e => {
      x = e.clientX;
      box.setPointerCapture(e.pointerId);
    };
    box.onpointermove = e => {
      if (x == null) return;
      this.stage.drag(e.clientX - x);
      x = e.clientX;
    };
    box.onpointerup = box.onpointercancel = () => {
      x = null;
    };
  }

  /* pages with their own files */
  loom(lab) {
    if (this.G.army && !lab) openSquadLoom(this);
    else openLoom(this, lab);
  }
  skein() {
    if (this.G.army) openSquads(this);
    else openSkein(this);
  }
  book() {
    openBook(this);
  }

  /* ============================== title ============================== */
  title() {
    const story = loadGame(),
      army = loadArmy(),
      count = army?.squads.reduce((n, s) => n + s.walk + s.rest, 0);
    // a mode: its big button, and a small one to start it over once there is something to lose
    const mode = (a, name, note, has, main) =>
      `<div class="mode">
        <button class="btn ${main ? '' : 'ghost'}" data-a="${a}"><span><b>${name}</b><small>${note}</small></span></button>
        ${has ? `<button class="btn ghost" data-a="${a}-new" aria-label="Start ${name} over">New</button>` : ''}
      </div>`;
    const page = el(
      'div',
      'screen title',
      `<div class="logo">
        <h1>${TITLE}</h1>
        <svg viewBox="0 0 320 40" aria-hidden="true"><path d="M4 22c40-26 62 18 100 4s30-26 14-26-16 34 18 34 40-22 74-16 60 20 106-6"/></svg>
      </div>
      <nav>
        ${mode('story', 'Story', story ? `Continue at level ${story.level}` : 'Bind wild kin and free the Warden', !!story, story || !army)}
        ${mode('giants', 'Giants', army ? `Continue with ${count} kinlings` : 'Lead an army against giants', !!army, !story && army)}
        <button class="btn ghost" data-a="lab">Merge lab</button>
        <div class="mode">
          <button class="btn ghost" data-a="how">How to play</button>
          <button class="btn ghost" data-a="settings">Settings</button>
        </div>
      </nav>
      <footer>\u00a9 Jacob Cooper \u00b7 JustForFunGames <span>Version ${VERSION}</span></footer>`,
    );
    const startOver = async mode => {
      const sure = await this.ask(
        'Start over?',
        mode === 'story'
          ? 'This replaces your story and every kin in it. Giants is not touched.'
          : 'This replaces your army and every giant you freed. The story is not touched.',
        'Start over',
        'Keep my game',
        true,
      );
      if (sure) this.app.play(true, mode);
    };
    page.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      this.snd('tap');
      if (a === 'story') this.app.play(!story, 'story');
      if (a === 'giants') this.app.play(!army, 'giants');
      if (a.endsWith('-new')) startOver(a.replace('-new', ''));
      if (a === 'lab') this.loom(true);
      if (a === 'how') this.how();
      if (a === 'settings') this.settings();
    };
    this.titlePage = page;
    this.open(page, { quiet: true });
    if (isIOS && !standalone() && !settings.hintSeen) setTimeout(() => this.homeHint(), 1400);
  }

  /* shown once, on iPhone Safari only */
  homeHint() {
    if (this.cur !== this.titlePage) return;
    const m = el(
      'div',
      'modal',
      `<div class="cloth">
        <h3>Play it full screen</h3>
        <p>In Safari, tap <span class="inl">${ICON.share}</span> and then \u201cAdd to Home Screen\u201d.
          From there it fills the whole phone and works offline.</p>
        <p>It is also the safe place for your game. Safari can clear a site you have not opened for a week.</p>
        <div class="btns"><button class="btn">Got it</button></div>
      </div>`,
    );
    $(m, 'button').onclick = () => {
      settings.hintSeen = true;
      saveSettings();
      this.snd('tap');
      m.remove();
    };
    this.popUp(m, this.titlePage);
  }

  /* ============================== in-game menu ============================== */
  pause() {
    const row = (a, ic, text) =>
      `<button class="btn ${a === 'resume' ? '' : 'ghost'}" data-a="${a}">${icon(ic)}${text}</button>`;
    const page = el(
      'div',
      'screen pause',
      `<div class="cloth">
        <h2>${TITLE}</h2>
        <nav>
          ${row('resume', 'play', 'Resume')}
          ${this.G.army ? row('skein', 'flock', 'Your army') : row('skein', 'hoop', 'Your skein')}
          ${row('book', 'book', 'Pattern book')}
          ${row('how', 'help', 'How to play')}
          ${row('settings', 'gear', 'Settings')}
          ${row('leave', 'leave', 'Leave')}
        </nav>
      </div>`,
    );
    const leave = async () => {
      const text = this.G.bossFight
        ? this.G.army
          ? 'Your progress is saved. The giant will settle down, and the knots you undid stay undone.'
          : 'Your progress is saved, but the Warden will have to be faced again from the start.'
        : 'Your progress is saved. You can pick up from here any time.';
      if (await this.ask('Leave the forest?', text, 'Leave', 'Stay')) this.app.leave();
    };
    page.onclick = e => {
      if (e.target === page && performance.now() - page.since > GUARD) return this.back();
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      this.snd('tap');
      if (a === 'resume') this.back();
      if (a === 'skein') this.skein();
      if (a === 'book') this.book();
      if (a === 'how') this.how();
      if (a === 'settings') this.settings();
      if (a === 'leave') leave();
    };
    this.open(page);
  }

  /* ============================== choosing your first kin ============================== */
  starter(ids) {
    return new Promise(res => {
      const G = this.G,
        kin = ids.map(id => makeKin(speciesGene(id), 2));
      let at = 0;
      const page = el(
        'div',
        'screen choose',
        `<div class="cloth">
          <div class="row"></div>
          <h3></h3>
          <p class="sub"></p>
          <p class="ab"></p>
          <button class="btn"></button>
        </div>`,
      );
      const row = $(page, '.row');
      const select = i => {
        at = i;
        const S = SPECIES[ids[i]],
          id = elementOf(kin[i]),
          E = ELEMENTS[id];
        $$(row, '.hoop').forEach((h, j) => h.classList.toggle('on', j === i));
        $(page, 'h3').textContent = S.name;
        $(page, '.sub').innerHTML =
          `${icon(id)} ${E.name}. ` +
          (this.G.army ? giftLine([id]) : `${moveName(id, S.move)}: ${MOVES[S.move].text}`);
        $(page, '.sub').style.setProperty('--c', cssColor(E.color));
        $(page, '.ab').textContent = S.about;
        $(page, '.btn').textContent = this.G.army
          ? `Set out with ${ARMY.start} ${S.name}s`
          : `Walk with ${S.name}`;
        // move the camera over to it
        const s = G.starters[i],
          p = s.km.group.position,
          a = angleTo(p, G.player.pos) + 0.35,
          y = groundHeight(p.x, p.z),
          tall = innerHeight > innerWidth;
        G.cam.shot = {
          t: 0,
          in: 0.55,
          from: new THREE.Vector3(p.x + Math.sin(a) * 3.9, y + 1.5, p.z + Math.cos(a) * 3.9),
          at: new THREE.Vector3(p.x, y + (tall ? -0.25 : 0.15), p.z),
        };
        s.rig.play('cheer', 1);
        this.app.audio.cry(s.c, 0.8);
      };
      kin.forEach((k, i) => {
        const tap = () => {
          this.snd('tap');
          select(i);
        };
        row.append(this.hoop(k, { tap }));
      });
      $(page, '.btn').onclick = () => {
        this.snd('tap');
        this.drop(page);
        this.cur = null;
        this.app.onScreensClosed(true);
        G.cam.shot = null;
        res(ids[at]);
      };
      this.open(page, { back: () => false });
      select(0);
    });
  }

  /* ============================== how to play ============================== */
  how(giants = !!this.G.army) {
    const L = settings.leftHanded,
      hybrid = weave(makeKin(speciesGene('brandle'), 4), makeKin(speciesGene('cobblet'), 4), 5);
    const sample = (id, stage) => makeKin(speciesGene(id), GROWTH.stageAt[stage - 1]);
    const pic = (id, stage = 2) =>
      `<img alt="${SPECIES[id].name}" data-kin="${id}" data-stage="${stage}" src="${this.P.get(speciesGene(id), stage)}">`;
    const step = (art, head, text) =>
      `<div class="step"><span class="ico">${art}</span><span><b>${head}</b>${text}</span></div>`;
    const tabs = `<div class="seg" role="group" aria-label="Mode">
        <button data-how="story" class="${giants ? '' : 'on'}">Story</button>
        <button data-how="giants" class="${giants ? 'on' : ''}">Giants</button>
      </div>`;
    const everywhere = `<h3>Finding your way</h3>
      ${step(ICON.ring, 'The ring', 'Swipe two thumbs the same way, or tap the small ring button. Swipe sideways to spin it, up or down for another ring, and tap what sits under the clasp.')}
      ${step(ICON.map, 'The map', 'Tap the little map to open the big one. Tap a lit lantern there to follow the thread to it.')}`;
    const story = `<h3>Moving</h3>
      ${step(ICON.walk, 'Walk and look', `Drag on the ${L ? 'right' : 'left'} to walk, on the ${L ? 'left' : 'right'} to look around. Tap a foe to keep your eyes on it.`)}

      <h3>Fighting</h3>
      ${step(ICON.staff, 'Swing', 'Tap for a three-hit combo, or hold to keep swinging. The third hit is the heavy one.')}
      ${step(ICON.dodge, 'Dodge', 'Red on the ground means a blow is coming. Roll through it at the last moment and time slows down.')}
      ${step(pic('brandle'), 'Call your kin', 'Tap a hoop to use that kin\u2019s move. Your staff takes on its element for a while.')}
      ${step(ICON.horn, 'Rally', 'Calls everyone back to you and shields them.')}

      <h3>Elements</h3>
      ${step(ICON.steam, 'Make them burst', 'Hit a foe with one element, then a different one. Ember then Tide bursts into Steam. The small mark over a foe shows what is clinging to it.')}

      <h3>Binding</h3>
      ${step(ICON.thread, 'Wind, then ease off', 'Hold to wind thread around a wild kin. When the ring turns red it is thrashing: let go, or the thread snaps. Tired and dazed kin wind much faster.')}

      <h3>Growing and weaving</h3>
      <div class="trio">${pic('brandle', 1)}${pic('brandle', 2)}${pic('brandle', 3)}</div>
      <p>Kin grow twice, at levels ${GROWTH.stageAt[1]} and ${GROWTH.stageAt[2]}, and gain new features each time.</p>
      <div class="trio sum">
        ${pic('brandle')}<i>${ICON.plus}</i>${pic('cobblet')}<i>${ICON.loom}</i>
        <img alt="${hybrid.name}" data-hybrid src="${this.P.of(hybrid)}">
      </div>
      <p>At the Loom, two kin become one. The first gives the body and the move. The second gives the
        spirit: its colors, its features, and an echo of its own move. You can weave a hybrid again.</p>
      ${everywhere}
      <p class="note">Press and hold any kin on this page to see it up close.</p>`;
    const army = `<h3>Leading</h3>
      ${step(ICON.throw, 'Throw', 'Tap to throw a kinling at whatever the ring on the ground marks. Hold to keep throwing. With nobody at hand, the same button swings your staff.')}
      ${step(pic('rillet'), 'Choose a squad', 'Tap a hoop to choose who you throw. Its number is how many are at hand.')}
      ${step(ICON.horn, 'Call back', 'Everyone in earshot drops what they are doing and comes back. Balls of yarn wind themselves up again.')}
      ${step(ICON.charge, 'Charge', 'Sends everyone close by at the nearest foe, knot or cocoon.')}
      ${step(ICON.dodge, 'Dodge', 'Red on the ground means a blow is coming. Roll, and the whole crowd jumps with you.')}

      <h3>Growing your army</h3>
      ${step(ICON.carry, 'Carry cocoons home', 'There are more kinlings inside. The number shows how many it takes to carry one to the Loom, or to any lantern you have lit. Wild kin leave a cocoon too, once you calm them.')}
      <div class="trio">${pic('zephare', 1)}${pic('zephare', 2)}${pic('zephare', 3)}</div>
      <p>A squad levels up together, and grows at levels ${GROWTH.stageAt[1]} and ${GROWTH.stageAt[2]}. Grown ones can take more blows, and elders carry double.</p>
      <div class="trio sum">
        ${pic('brandle')}<i>${ICON.plus}</i>${pic('cobblet')}<i>${ICON.loom}</i>
        <img alt="${hybrid.name}" data-hybrid src="${this.P.of(hybrid)}">
      </div>
      <p>At the Loom, two squads are woven two by two. One woven kinling is worth more than the pair it came
        from, and only so many can walk with you.</p>

      <h3>Giants</h3>
      ${step(ICON.giant, 'Unpick the knots', 'Throw your army at the pale knots. When the last one comes undone the giant topples, and the golden crown knot opens for a few seconds. That is the time to charge.')}
      ${step(ICON.horn, 'Before it shakes', 'When the horn button glows, it is about to shake everyone off. Call them back in time.')}
      ${step(ICON.steam, 'Mix your elements', 'Two elements on one knot burst together. Send two squads at once.')}
      ${step(ICON.ember, 'Mind who you send', 'Ember squads do not mind fire. Tide squads do not mind cold. Gale squads land on their feet, and stone squads take one more blow. A woven squad has the gifts of both.')}
      ${everywhere}
      <p class="note">Press and hold any kin on this page to see it up close.</p>`;
    const page = this.sheet('How to play', tabs + (giants ? army : story));
    page.addEventListener('click', e => {
      const to = e.target.closest('[data-how]')?.dataset.how;
      if (!to || (to === 'giants') === giants) return;
      this.snd('tap');
      this.drop(this.cur);
      this.cur = null;
      this.how(to === 'giants');
    });
    for (const img of $$(page, '[data-kin]'))
      this.hold(img, sample(img.dataset.kin, +img.dataset.stage));
    this.hold($(page, '[data-hybrid]'), hybrid);
    this.open(page);
  }

  /* ============================== settings ============================== */
  settings() {
    const slider = (key, name, min, max, step) =>
      `<label class="opt"><span>${name}</span>
        <input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${settings[key]}">
      </label>`;
    const toggle = (key, name, note) =>
      `<label class="opt"><span>${name}${note ? `<small>${note}</small>` : ''}</span>
        <input type="checkbox" class="sw" data-k="${key}" ${settings[key] ? 'checked' : ''}>
      </label>`;
    const choice = (key, name, options) =>
      `<div class="opt"><span>${name}</span><div class="seg">${Object.entries(options)
        .map(
          ([v, label]) =>
            `<button data-seg="${key}" data-v="${v}" class="${settings[key] === v ? 'on' : ''}">${label}</button>`,
        )
        .join('')}</div></div>`;
    const any = () => loadGame() || loadArmy();
    const dyes = Object.entries(DYES)
      .map(
        ([id, d]) =>
          `<button data-dye="${id}" aria-label="${d.name}" class="${settings.cloak === id ? 'on' : ''}" style="--a:${cssColor(d.cloak)};--b:${cssColor(d.hem)}"></button>`,
      )
      .join('');

    const page = this.sheet(
      'Settings',
      `<h3>You</h3>
      <div class="opt"><span>Name</span><button class="btn ghost small" data-name>${esc(settings.name)}</button></div>
      <div class="opt"><span>Cloak dye</span><div class="dyes">${dyes}</div></div>

      <h3>Sound and feel</h3>
      ${slider('music', 'Music', 0, 1, 0.05)}
      ${slider('sound', 'Effects', 0, 1, 0.05)}
      ${toggle('haptics', 'Vibration', 'Where the phone supports it')}
      ${toggle('shake', 'Screen shake')}

      <h3>Controls</h3>
      ${slider('buttonSize', 'Button size', 0.8, 1.25, 0.05)}
      ${slider('buttonOpacity', 'Button visibility', 0.35, 1, 0.05)}
      ${toggle('leftHanded', 'Left-handed layout')}
      ${slider('lookSpeed', 'Look speed', 0.4, 2, 0.1)}
      ${toggle('invertLook', 'Invert up and down')}
      ${slider('cameraDistance', 'Camera distance', 0.75, 1.35, 0.05)}

      <h3>Map and ring</h3>
      ${toggle('miniMap', 'Map in the corner')}
      ${toggle('mapTurns', 'Map turns with you', 'Off keeps north at the top')}
      ${toggle('ringSwipe', 'Two-thumb swipe', 'Opens the ring. The small ring button always works')}
      ${toggle('ringPauses', 'The ring pauses the game')}

      <h3>Picture</h3>
      ${choice('look', 'Look', { smooth: 'Smooth', retro: 'Retro' })}
      ${choice('quality', 'Detail', { auto: 'Auto', high: 'High', low: 'Low' })}

      <h3>Saved games</h3>
      <p>The story and Giants save by themselves on this phone. A copy holds both and lets you move them,
        for example from Safari to the Home Screen app, which keeps its own save.</p>
      <div class="btns saves">
        <button class="btn ghost small" data-save="copy" ${any() ? '' : 'disabled'}>Save a copy</button>
        <button class="btn ghost small" data-save="load">Load a copy</button>
        <button class="btn ghost small" data-save="erase" ${any() ? '' : 'disabled'}>Erase</button>
      </div>
      <input type="file" accept=".txt,text/plain" hidden>
      <p class="note center">Version ${VERSION}</p>`,
    );

    const apply = key => {
      saveSettings();
      this.app.applySettings(key);
    };
    page.addEventListener('input', e => {
      const key = e.target.dataset.k;
      if (!key) return;
      settings[key] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      apply(key);
    });
    page.addEventListener('change', e => {
      if (e.target.dataset.k) this.snd('tap');
    });
    const choose = (key, value, buttons, on) => {
      this.snd('tap');
      settings[key] = value;
      buttons.forEach(b => b.classList.toggle('on', b === on));
      apply(key);
    };
    const rename = async () => {
      const v = await this.askText('Your name', settings.name, 12);
      if (!v) return;
      settings.name = v;
      $(page, '[data-name]').textContent = v;
      apply('name');
    };
    const erase = async () => {
      const sure = await this.ask(
        'Erase both games?',
        'Your story and your army are lost: every kin, squad and lantern. This cannot be undone.',
        'Erase',
        'Keep',
        true,
      );
      if (!sure) return;
      eraseGames();
      this.app.erased();
    };
    const load = async file => {
      const text = file ? await file.text() : '';
      if (!text) return;
      const has = lookIn(text);
      if (!has) {
        await this.ask(
          'That is not a saved game',
          'Pick a file that Loomwild made with \u201cSave a copy\u201d.',
          'OK',
          '',
        );
        return;
      }
      const lost = [
        has.story && loadGame() && 'your story',
        has.giants && loadArmy() && 'your army',
      ].filter(Boolean);
      if (lost.length) {
        const sure = await this.ask(
          'Load this copy?',
          `It replaces ${lost.join(' and ')} on this phone.`,
          'Load it',
          'Keep mine',
          true,
        );
        if (!sure) return;
      }
      loadCopy(text);
      this.app.erased(); // back to the title, where Continue now opens the copy
    };
    const picker = $(page, 'input[type=file]');
    picker.onchange = () => {
      load(picker.files[0]);
      picker.value = '';
    };
    page.onclick = e => {
      const seg = e.target.closest('[data-seg]'),
        dye = e.target.closest('[data-dye]');
      if (seg) choose(seg.dataset.seg, seg.dataset.v, [...seg.parentNode.children], seg);
      if (dye) choose('cloak', dye.dataset.dye, [...dye.parentNode.children], dye);
      if (e.target.closest('[data-name]')) rename();
      const save = e.target.closest('[data-save]')?.dataset.save;
      if (save) this.snd('tap');
      if (save === 'copy') {
        this.app.saveNow();
        shareCopy();
      }
      if (save === 'load') picker.click();
      if (save === 'erase') erase();
    };
    this.open(page);
  }

  /* ============================== lanterns ============================== */
  /* here = the lantern you are resting at, or -1 for the village. Returns false if there is nowhere to go yet. */
  lanterns(here) {
    const G = this.G,
      places = [[-1, 'Lanternroot'], ...G.save.lit.map(i => [i, G.world.shrines[i].name])];
    if (places.length < 2) return false;
    const row = ([i, name]) =>
      i === here
        ? `<button class="btn" data-i="${i}">${icon('rest')}Stay here</button>`
        : `<button class="btn ghost" data-i="${i}">${icon('light')}${name}</button>`;
    const page = el(
      'div',
      'screen pause',
      `<div class="cloth">
        <h2>Follow a lantern</h2>
        <p class="sub">You are rested, and your thread is wound.</p>
        <nav>${places.map(row).join('')}</nav>
      </div>`,
    );
    page.onclick = e => {
      if (e.target === page && performance.now() - page.since > GUARD) return this.back();
      const b = e.target.closest('[data-i]');
      if (!b) return;
      this.back();
      if (+b.dataset.i !== here) G.travel(+b.dataset.i);
    };
    this.open(page);
    return true;
  }

  /* ============================== the end of the slice ============================== */
  ending() {
    const { stats, played } = this.G.save,
      minutes = Math.max(1, Math.round(played / 60));
    const page = el(
      'div',
      'screen pause end',
      `<div class="cloth">
        <h2>The color is back</h2>
        <p>Selvedge is free, and the Hush has let go of the forest. A fourth kin can walk with you now,
          and stranger ones have begun to wander the glades.</p>
        <p class="st">
          <span>Bound <b>${stats.bound}</b></span>
          <span>Woven <b>${stats.woven}</b></span>
          <span>Calmed <b>${stats.calmed}</b></span>
          <span>Minutes <b>${minutes}</b></span>
        </p>
        <p class="note">This is the end of the first slice of ${TITLE}. Thank you for playing.</p>
        <button class="btn">Keep exploring</button>
      </div>`,
    );
    $(page, '.btn').onclick = () => this.back();
    this.open(page);
  }
}
