// RING — the menu that spins around you. Swipe two thumbs the same way to open it (or tap the
// small ring button). Sideways swipes spin it, up and down swipes change rings, and whatever is
// under the brass clasp at the top is what a tap uses.
//
// The rings themselves are plain lists, made fresh each time by storyRings() below, or by the army
// in Giants mode:  { id, name, icon, items: [{ icon or img, name, note, count, on, off, run }] }
//   on  = a small light: this one is in use now        off = why it cannot be used right now
//   run = what it does. Return another list to show that next ("who steps back?")
import * as THREE from '../three.js';
import { ICON, icon } from './icons.js';
import { openMap } from './map.js';
import { ELEMENTS, cssColor } from '../kin/elements.js';
import { elementOf } from '../kin/genome.js';
import { MOVES, moveName } from '../game/moves.js';
import { COMPANION } from '../config.js';
import { settings } from '../core/save.js';
import { $, $$, el, esc, clamp, damp, wrap, TAU } from '../core/util.js';

const WAY = { up: 0, right: 1, left: 2, down: 3 }; // which ring each swipe opens
const STEP = 46; // drag this far sideways to move one place, in pixels
const FLICK = 46; // ...and this far up or down to change rings
const MOST = 12; // items on one ring

export class Ring {
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.at = 0; // the ring on show
    this.pick = {}; // what was chosen last time, for each ring
    this.on = false;
    addEventListener('keydown', e => this.on && !e.repeat && this.key(e.code));
  }
  get G() {
    return this.app.G;
  }

  /* ---------- opening and closing ---------- */
  open(way) {
    const G = this.G;
    if (this.on) {
      if (way) this.turnTo(WAY[way]);
      return;
    }
    if (G.frozen || G.player.down || G.bind.on) return;
    this.on = true;
    if (way) this.at = WAY[way];
    this.build();
    this.app.ringOpened(settings.ringPauses);
    this.rings = this.make();
    this.at = clamp(this.at, 0, this.rings.length - 1);
    this.show(this.rings[this.at]);
    this.grow = 0;
    this.snd('open');
    this.app.haptic(12);
    this.lay();
  }
  close(quiet) {
    if (!this.on) return;
    this.on = false;
    const e = this.e;
    e.classList.add('out');
    setTimeout(() => e.remove(), 180);
    if (!quiet) this.snd('close');
    this.app.ringClosed();
  }
  snd(n) {
    this.app.audio.play(n);
  }
  make() {
    return this.G.army ? this.G.army.rings() : storyRings(this.app);
  }

  /* ---------- the page ---------- */
  build() {
    const e = (this.e = el(
      'div',
      'dial',
      `<div class="dial-dim"></div>
      <svg class="dial-hoop" viewBox="-200 -200 400 400" aria-hidden="true">
        <g class="spokes"></g><circle class="wood"/><circle class="stitch"/>
      </svg>
      <div class="dial-clasp"></div>
      <div class="dial-items"></div>
      <button class="dial-say"><h3></h3><p></p></button>
      <nav class="dial-tabs"></nav>
      <button class="round small dial-x" aria-label="Close the ring">${ICON.close}</button>`,
    ));
    this.root.append(e);
    void e.offsetWidth;
    e.classList.add('in');
    this.q = {
      hoop: $(e, '.dial-hoop'),
      spokes: $(e, '.spokes'),
      wood: $(e, '.wood'),
      stitch: $(e, '.stitch'),
      items: $(e, '.dial-items'),
      clasp: $(e, '.dial-clasp'),
      say: $(e, '.dial-say'),
      name: $(e, '.dial-say h3'),
      note: $(e, '.dial-say p'),
      tabs: $(e, '.dial-tabs'),
    };
    this.hands(e);
  }
  /* one finger does everything: tap, drag sideways, flick up or down */
  hands(e) {
    let d = null;
    e.addEventListener('pointerdown', ev => {
      if (d) return;
      ev.preventDefault();
      d = {
        id: ev.pointerId,
        x: ev.clientX,
        y: ev.clientY,
        rot: this.goal,
        way: null,
        t: ev.target,
      };
      try {
        e.setPointerCapture(ev.pointerId);
      } catch {
        /* synthetic */
      }
    });
    e.addEventListener('pointermove', ev => {
      if (!d || ev.pointerId !== d.id) return;
      const dx = ev.clientX - d.x,
        dy = ev.clientY - d.y;
      if (!d.way && Math.hypot(dx, dy) > 10)
        d.way = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'spin' : 'turn';
      if (d.way === 'spin' && this.n > 1) {
        this.goal = d.rot + dx / STEP;
        this.choose(this.under(), true);
      }
    });
    const up = ev => {
      if (!d || ev.pointerId !== d.id) return;
      const { way, t } = d,
        dy = ev.clientY - d.y,
        x = d.x,
        y = d.y;
      d = null;
      if (ev.type === 'pointercancel') return void (this.goal = Math.round(this.goal));
      if (way === 'spin') this.goal = Math.round(this.goal);
      else if (way === 'turn') {
        if (Math.abs(dy) > FLICK) this.turnTo(this.at + (dy < 0 ? 1 : -1));
      } else this.tap(t, x, y);
    };
    e.addEventListener('pointerup', up);
    e.addEventListener('pointercancel', up);
  }
  tap(t, x, y) {
    if (t.closest('.dial-x')) return this.close();
    const tab = t.closest('[data-tab]');
    if (tab) return this.turnTo(+tab.dataset.tab);
    if (t.closest('.dial-say')) return this.use();
    const item = t.closest('.dial-item');
    if (item) {
      const i = +item.dataset.i;
      if (i === this.sel) return this.use();
      let by = (((i - this.sel) % this.n) + this.n) % this.n;
      if (by > this.n / 2) by -= this.n; // the short way round
      this.goal = Math.round(this.goal) - by;
      return this.choose(i, true);
    }
    // a tap well outside the hoop puts the ring away; one inside it does nothing
    if (Math.hypot(x - this.x, y - this.y) > this.R + 46) this.close();
  }
  key(code) {
    if (code === 'KeyQ') this.close();
    if (code === 'ArrowLeft' || code === 'KeyA') this.spin(-1);
    if (code === 'ArrowRight' || code === 'KeyD') this.spin(1);
    if (code === 'ArrowUp' || code === 'KeyW') this.turnTo(this.at + 1);
    if (code === 'ArrowDown' || code === 'KeyS') this.turnTo(this.at - 1);
    if (code === 'Enter' || code === 'Space' || code === 'KeyJ') this.use();
  }
  spin(by) {
    this.goal = Math.round(this.goal - by);
    this.choose(this.under(), true);
  }
  /* the item that sits under the clasp */
  under() {
    return this.n ? ((Math.round(-this.goal) % this.n) + this.n) % this.n : 0;
  }

  /* ---------- filling a ring ---------- */
  turnTo(i) {
    const n = this.rings.length;
    this.rings = this.make(); // fresh, in case something changed while the game kept going
    this.at = ((i % n) + n) % n;
    this.show(this.rings[this.at]);
    this.grow = 0.35;
    this.snd('open');
  }
  show(ring) {
    this.ring = ring;
    const L = (this.list = ring.items.slice(0, MOST)),
      Q = this.q;
    this.n = L.length;
    Q.items.innerHTML = '';
    this.nodes = L.map((it, i) => {
      const b = el(
        'button',
        `dial-item${it.on ? ' on' : ''}${it.off ? ' off' : ''}${it.img ? ' pic' : ''}`,
        `${it.img ? `<img alt="" draggable="false" src="${it.img}">` : ICON[it.icon] || ''}
        ${it.count != null ? `<span class="n">${it.count}</span>` : ''}`,
      );
      b.dataset.i = i;
      b.setAttribute('aria-label', it.name);
      if (it.color) b.style.setProperty('--c', it.color);
      Q.items.append(b);
      return b;
    });
    Q.spokes.innerHTML = L.map(() => '<line/>').join('');
    this.lines = $$(Q.spokes, 'line');
    Q.tabs.innerHTML = this.rings
      .map(
        (r, i) =>
          `<button data-tab="${i}" class="${i === this.at ? 'on' : ''}">${icon(r.icon)}<span>${r.name}</span></button>`,
      )
      .join('');
    const last = L.findIndex(it => it.id != null && it.id === this.pick[ring.id]),
      now = L.findIndex(it => it.on),
      sel = Math.max(0, last >= 0 ? last : now);
    this.goal = -sel;
    this.rot = this.goal + 0.9; // it arrives still turning
    this.sel = -1;
    this.choose(sel);
    if (!this.n) {
      Q.name.textContent = ring.name;
      Q.note.textContent = ring.empty || 'Nothing here yet.';
    }
  }
  choose(i, click) {
    if (i === this.sel || !this.n) return;
    this.sel = i;
    const it = this.list[i];
    this.nodes.forEach((b, j) => b.classList.toggle('sel', j === i));
    this.q.name.innerHTML = esc(it.name);
    this.q.note.innerHTML = it.off || it.note || '';
    this.q.say.classList.toggle('off', !!it.off);
    this.q.say.style.setProperty('--c', it.color || '');
    if (click) {
      this.snd('tap');
      this.app.haptic(5);
    }
  }
  use() {
    const it = this.list[this.sel];
    if (!it) return;
    if (it.off) {
      this.snd('no');
      const b = this.nodes[this.sel];
      b.classList.remove('shake');
      void b.offsetWidth;
      b.classList.add('shake');
      return;
    }
    if (it.id != null) this.pick[this.ring.id] = it.id;
    this.app.haptic(14);
    if (it.next) {
      // a second question, on a ring of its own
      this.snd('open');
      this.show(it.next());
      this.grow = 0.35;
      return;
    }
    this.close(true);
    this.snd('tap');
    it.run();
  }

  /* ---------- each frame ---------- */
  /* the hoop is centered on you, but never so far over that part of it leaves the screen */
  lay() {
    const W = innerWidth,
      H = innerHeight,
      tall = H > W,
      P = this.G.player.pos,
      v = new THREE.Vector3(P.x, P.y + 0.8, P.z).project(this.G.camera);
    this.R = tall ? clamp(W * 0.345, 104, 150) : clamp(H * 0.31, 96, 150);
    const pad = this.R + 42;
    this.x = clamp((v.x * 0.5 + 0.5) * W, pad, W - pad);
    this.y = tall
      ? clamp((-v.y * 0.5 + 0.5) * H, pad + 128, H - pad - 104)
      : clamp((-v.y * 0.5 + 0.5) * H, pad + 4, H - pad - 4);
    if (!tall) this.x = clamp(this.x, W * 0.5 - 20, W * 0.5 + 20);
    const s = this.e.style;
    s.setProperty('--x', this.x + 'px');
    s.setProperty('--y', this.y + 'px');
    s.setProperty('--r', this.R + 'px');
    this.q.wood.setAttribute('r', this.R);
    this.q.stitch.setAttribute('r', this.R);
  }
  update(dt) {
    if (!this.on) return;
    if (!settings.ringPauses) this.lay();
    this.grow = Math.min(1, this.grow + dt * 5.5);
    this.rot = damp(this.rot, this.goal, 15, dt);
    const out = 1 - (1 - this.grow) ** 3,
      r = this.R * (0.35 + 0.65 * out),
      n = this.n;
    for (let i = 0; i < n; i++) {
      const a = ((i + this.rot) / n) * TAU + (1 - out) * 1.6,
        x = Math.sin(a) * r,
        y = -Math.cos(a) * r,
        near = Math.max(0, 1 - Math.abs(wrap(a)) / 0.7); // grows a little as it reaches the clasp
      this.nodes[i].style.transform =
        `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(0.86 + 0.3 * near).toFixed(3)})`;
      const L = this.lines[i];
      L.setAttribute('x2', x.toFixed(1));
      L.setAttribute('y2', y.toFixed(1));
      L.setAttribute('class', i === this.sel ? 'sel' : '');
    }
  }
}

/* ============================== what is on the rings in the story ============================== */
const STANCES = {
  free: ['staff', 'Fight freely', 'They take on anything that turns angry near you.'],
  close: ['hoop', 'Stay close', 'They only fight what comes within a few steps of you.'],
  hold: ['rest', 'Hold back', 'They wait at your side, and fight only when you call on them.'],
};
/* places you can follow the thread to. Used by both modes */
export function lanternItems(G) {
  const busy = G.fighting || G.bossFight ? 'Not while a fight is on.' : '';
  return [[-1, 'Lanternroot'], ...G.save.lit.map(i => [i, G.world.shrines[i].name])].map(
    ([i, name]) => ({
      id: 'l' + i,
      icon: i < 0 ? 'loom' : 'light',
      name,
      note: i < 0 ? 'Home, and the Loom.' : 'Follow the thread to this lantern.',
      off: busy,
      color: '#ffc65a',
      run: () => G.travel(i),
    }),
  );
}
export function pageItems(app, more = []) {
  const ui = app.screens,
    page = (id, ic, name, note, run) => ({
      id,
      icon: ic,
      name,
      note,
      run: () => {
        app.hold();
        run();
      },
    });
  return [
    page('map', 'map', 'Map', 'Where everything is.', () => openMap(ui)),
    ...more.map(m => page(...m)),
    page('how', 'help', 'How to play', 'Every control and idea, with pictures.', () => ui.how()),
    page('settings', 'gear', 'Settings', 'Sound, buttons, camera and saves.', () => ui.settings()),
    page('menu', 'menu', 'Menu', 'Pause, or leave the forest.', () => ui.pause()),
  ];
}

function storyRings(app) {
  const G = app.G,
    s = G.save,
    ui = app.screens,
    color = k => cssColor(ELEMENTS[elementOf(k)].color),
    title = k => `${k.name}, level ${k.level}`;
  /* the ones beside you: use their move */
  const walking = G.skein.map((c, i) => {
    const g = c.kin.gene,
      M = MOVES[g.move],
      wait = Math.ceil(c.cd);
    return {
      id: c.kin.id,
      img: ui.P.of(c.kin),
      name: title(c.kin),
      note: `<b>${moveName(c.element, g.move)}</b>. ${M.text}`,
      color: color(c.kin),
      on: c.ready,
      count: c.away || c.cd <= 0 ? null : wait,
      off: c.away
        ? 'Re-weaving itself. It will be back in a moment.'
        : wait > 0
          ? `Ready in ${wait}`
          : '',
      run: () => G.callKin(i),
    };
  });
  /* the ones waiting at the Loom: trade places */
  const waiting = s.kin
    .filter(k => !s.skein.includes(k.id))
    .sort((a, b) => b.level - a.level)
    .slice(0, MOST - walking.length)
    .map(k => {
      const room = s.skein.length < G.slots,
        busy = G.fighting || G.bossFight;
      const it = {
        id: k.id,
        img: ui.P.of(k),
        name: title(k),
        note: room
          ? 'Waiting at the Loom. Call it to your side.'
          : 'Waiting at the Loom. Trade places with someone.',
        color: color(k),
        off: busy ? 'You can change your skein when the fight is over.' : '',
        run: () => G.walkWith(k.id),
      };
      it.resting = true;
      if (!room)
        it.next = () => ({
          id: 'swap',
          name: 'Swap',
          items: G.skein.map((c, i) => ({
            img: ui.P.of(c.kin),
            name: title(c.kin),
            note: `Goes back to the Loom, and ${esc(k.name)} takes its place.`,
            color: color(c.kin),
            run: () => G.walkWith(k.id, i),
          })),
        });
      return it;
    });
  const stance = s.stance || 'free',
    rallyIn = Math.ceil(G.rallyT);
  return [
    {
      id: 'skein',
      name: 'Skein',
      icon: 'hoop',
      items: [...walking, ...waiting],
      empty: 'No kin walk with you yet.',
    },
    {
      id: 'orders',
      name: 'Orders',
      icon: 'horn',
      items: [
        ...Object.entries(STANCES).map(([id, [ic, name, note]]) => ({
          id,
          icon: ic,
          name,
          note,
          on: stance === id,
          run: () => G.setStance(id),
        })),
        {
          id: 'rally',
          icon: 'horn',
          name: 'Rally',
          note: `Call everyone back, shielded for ${Math.round(COMPANION.rally.shield)} seconds.`,
          off: !G.skein.length
            ? 'No kin walk with you yet.'
            : rallyIn > 0
              ? `Ready in ${rallyIn}`
              : '',
          run: () => G.rally(),
        },
      ],
    },
    { id: 'lanterns', name: 'Lanterns', icon: 'light', items: lanternItems(G) },
    {
      id: 'pages',
      name: 'Pages',
      icon: 'book',
      items: pageItems(app, [
        [
          'skein',
          'hoop',
          'Your skein',
          'Look after your kin, and choose who walks.',
          () => ui.skein(),
        ],
        [
          'book',
          'book',
          'Pattern book',
          'Kin you have met, elements and reactions.',
          () => ui.book(),
        ],
      ]),
    },
  ];
}
