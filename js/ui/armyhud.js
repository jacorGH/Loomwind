// ARMY HUD — what changes on the screen in Giants mode: squads on the hoops, throw, horn and charge
// on the buttons, a number over every cocoon, and the bar of the giant you are fighting.
import * as THREE from '../three.js';
import { ICON, icon } from './icons.js';
import { lanternItems, pageItems } from './ring.js';
import { ELEMENTS } from '../kin/elements.js';
import { GROWTH } from '../kin/genome.js';
import { ARMY, GIANTS } from '../config.js';
import { pressable } from '../core/input.js';
import { $, $$, clamp, el, dist2 } from '../core/util.js';

const v = new THREE.Vector3();
const LABELS = 5; // numbers over cocoons at the same time

export class ArmyHud {
  constructor(hud, A, app) {
    this.hud = hud;
    this.A = A;
    this.G = A.G;
    this.app = app;
    const Q = hud.q,
      h = hud.h;
    h.classList.add('army');
    this.old = { atk: Q.atk.innerHTML, bind: Q.bind.innerHTML };
    Q.atk.innerHTML = ICON.throw;
    Q.atk.setAttribute('aria-label', 'Throw a kinling');
    Q.bind.innerHTML = ICON.horn;
    Q.bind.setAttribute('aria-label', 'Call everyone back');
    this.charge = el('button', 'round act charge', ICON.charge);
    this.charge.setAttribute('aria-label', 'Send everyone');
    $(h, '.pad').append(this.charge);
    pressable(this.charge, () => A.charge());
    this.pips = el('div', 'knots');
    Q.boss.append(this.pips);
    this.labels = Array.from({ length: LABELS }, () => {
      const e = el('div', 'load');
      e.hidden = true;
      hud.w.append(e);
      return { e, c: null, key: '' };
    });
    this.key = '';
    this.squads(true);
  }
  leave() {
    const { hud } = this,
      Q = hud.q;
    hud.h.classList.remove('army', 'four');
    Q.atk.innerHTML = this.old.atk;
    Q.atk.setAttribute('aria-label', 'Attack');
    Q.bind.innerHTML = this.old.bind;
    Q.bind.setAttribute('aria-label', 'Bind');
    Q.count = $(Q.bind, '.count');
    this.charge.remove();
    this.pips.remove();
    for (const l of this.labels) l.e.remove();
    this.giantBar(null);
    hud.hk = '';
    hud.lsp = null;
  }

  /* ---------- squads on the hoops ---------- */
  squads(force) {
    const A = this.A,
      L = A.shown(),
      key = L.map(s => s.kin.id + s.stage + s.level + (s === A.pick)).join();
    if (key === this.key && !force) return;
    this.key = key;
    const H = this.hud.q.hoops;
    H.innerHTML = '';
    this.nodes = L.map((s, i) => {
      const b = el(
        'button',
        `hoop squad${s === A.pick ? ' on' : ''}`,
        `<img alt="" draggable="false" src="${this.hud.P.of(s.kin)}">
        <span class="el" style="--c:${s.color}">${ICON[s.el]}</span><span class="n"></span>`,
      );
      b.setAttribute('aria-label', `Throw ${s.name}s`);
      b.style.setProperty('--c', s.color);
      H.append(b);
      let hold = null;
      pressable(
        b,
        () => {
          hold = setTimeout(() => {
            hold = null;
            this.hud.peek(s.kin);
          }, 480);
        },
        e => {
          if (hold) {
            clearTimeout(hold);
            hold = null;
            if (e.type === 'pointerup') A.choose(s);
          } else this.hud.peek(null);
        },
      );
      return { b, s, n: $(b, '.n'), last: '' };
    });
    H.className = 'hoops n' + L.length;
    this.hud.h.classList.toggle('four', L.length > 3); // the context button makes room
    H.hidden = !L.length;
  }

  /* ---------- a giant's bar: its crown, and a pip for every knot ---------- */
  giantBar(g) {
    const Q = this.hud.q;
    this.hud.bossBar(!!g);
    this.giant = g;
    $(Q.boss, 'span').textContent = g ? g.def.title : 'Selvedge, Warden of the Hem';
    this.pips.innerHTML = g ? g.knots.map(() => '<i></i>').join('') : '';
    this.pipE = $$(this.pips, 'i');
  }

  update(dt) {
    const A = this.A,
      Q = this.hud.q;
    this.squads();
    for (const o of this.nodes || []) {
      const t = o.s.ready + '/' + o.s.out;
      if (t === o.last) continue;
      o.last = t;
      o.n.textContent = o.s.ready;
      o.b.classList.toggle('none', !o.s.ready);
    }
    const out = Math.min(A.out, A.cap),
      count = `${out}/${A.cap}/${A.resting}`;
    if (count !== this.count) {
      this.count = count;
      Q.lv.innerHTML = `${icon('flock')} ${out}<small> of ${A.cap}</small>${A.resting ? `<small class="at">${icon('loom')}${A.resting}</small>` : ''}`;
    }
    // the big button throws while anyone is at hand, and swings your staff when nobody is
    const has = !!A.nextUp();
    if (has !== this.has) {
      this.has = has;
      Q.atk.innerHTML = has ? ICON.throw : ICON.staff;
    }
    Q.bind.classList.toggle('glow', !!A.giant?.warnShake && A.giant.hanging > 0);
    this.charge.classList.toggle('glow', A.giant?.mode === 'down');
    this.charge.style.setProperty('--cd', clamp(A.chargeT / ARMY.chargeWait));
    this.charge.classList.toggle('cooling', A.chargeT > 0);
    const g = this.giant;
    if (g) {
      const c = clamp(g.crown.hp / g.crown.maxHp);
      Q.bi.style.transform = `scaleX(${c})`;
      this.hud.bg += (c - this.hud.bg) * Math.min(1, dt * 3);
      Q.bb.style.transform = `scaleX(${this.hud.bg})`;
      const down = g.mode === 'down';
      Q.bw.style.transform = `scaleX(${down ? clamp(g.downT / GIANTS.down) : 0})`;
      Q.bw.classList.toggle('dazed', down);
      g.knots.forEach((k, i) => {
        this.pipE[i].classList.toggle('off', k.hp <= 0);
        this.pipE[i].style.setProperty('--k', clamp(k.hp / k.maxHp));
      });
    }
    this.numbers();
  }
  /* how many are carrying, out of how many it takes */
  numbers() {
    const { A, G } = this,
      P = G.player.pos,
      want = A.cocoons
        .filter(c => !c.home && (c.coming > 0 || dist2(c.pos, P) < 7) && dist2(c.pos, P) < 34)
        .sort((a, b) => dist2(a.pos, P) - dist2(b.pos, P))
        .slice(0, LABELS),
      o = {};
    this.labels.forEach((l, i) => {
      const c = want[i];
      l.e.hidden = !c;
      if (!c) return;
      v.copy(c.mesh.position);
      v.y += c.size + 0.45;
      const on = this.hud.project(v.clone(), o),
        n = c.strength,
        key = n + '/' + c.need;
      l.e.style.opacity = on ? 1 : 0;
      l.e.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`;
      if (key === l.key && l.c === c) return;
      l.key = key;
      l.c = c;
      l.e.innerHTML = `<b>${n}</b> of ${c.need}`;
      l.e.classList.toggle('go', n >= c.need);
    });
  }

  /* ---------- the ring menu ---------- */
  rings() {
    const { A, G, app } = this,
      ui = app.screens;
    return [
      {
        id: 'squads',
        name: 'Squads',
        icon: 'flock',
        empty: 'Nobody follows you yet.',
        items: A.squads.map(s => ({
          id: s.kin.id,
          img: ui.P.of(s.kin),
          name: `${s.name}s, level ${s.level}`,
          note: `${s.out} with you${s.kin.rest ? `, ${s.kin.rest} resting at the Loom` : ''}. ${
            GROWTH.stageNames[s.stage - 1]
          } ${ELEMENTS[s.el].name}. ${s.gift}`,
          color: s.color,
          count: s.out,
          on: s === A.pick,
          off: s.out ? '' : 'All of them are resting. Bring them along at the Loom or a lantern.',
          run: () => A.choose(s),
        })),
      },
      {
        id: 'orders',
        name: 'Orders',
        icon: 'horn',
        items: [
          {
            id: 'charge',
            icon: 'charge',
            name: 'Charge',
            note: 'Everyone close by goes for the nearest foe, knot or cocoon.',
            run: () => A.charge(),
          },
          {
            id: 'call',
            icon: 'horn',
            name: 'Call back',
            note: 'Everyone in earshot drops what they are doing.',
            run: () => (A.horn(true), A.horn(false)),
          },
          {
            id: 'fetch',
            icon: 'carry',
            name: 'Fetch cocoons',
            note: 'Send just enough of them to each cocoon in sight.',
            run: () => A.fetch(),
          },
          {
            id: 'stay',
            icon: 'stay',
            name: A.stay ? 'Follow me' : 'Wait here',
            note: A.stay
              ? 'Everyone comes along again.'
              : 'They stay on this spot until you blow the horn.',
            on: !!A.stay,
            run: () => A.wait(),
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
            'squads',
            'flock',
            'Your army',
            'Every squad, and who walks with you.',
            () => ui.skein(),
          ],
          ['book', 'book', 'Pattern book', 'Elements and what they do together.', () => ui.book()],
        ]),
      },
    ];
  }
}
